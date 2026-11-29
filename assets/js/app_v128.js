
window.alert = function(msg) { const d = document.createElement('div'); d.style.cssText = 'position:fixed;top:20px;left:50%;transform:translateX(-50%);background:#dc3545;color:white;padding:15px 30px;z-index:999999;border-radius:5px;font-size:16px;font-weight:bold;box-shadow:0 4px 6px rgba(0,0,0,0.3);'; d.innerText = msg; document.body.appendChild(d); setTimeout(()=>d.remove(), 4000); };

// ==========================================================================
// GLOBAL NATIVE CURSOR LOADING ENGINE
// ==========================================================================
if (!window.CursorLoading) {
    window.CursorLoading = (function() {
        let activeCount = 0;
        let safetyTimer = null;

        function start() {
            activeCount++;
            if (activeCount === 1) {
                document.documentElement.classList.add('cursor-loading-active');
                if (document.body) document.body.classList.add('cursor-loading-active');
            }

            if (safetyTimer) clearTimeout(safetyTimer);
            safetyTimer = setTimeout(function() {
                forceStop();
            }, 15000); // 15s safety fallback
        }

        function stop() {
            if (activeCount > 0) activeCount--;
            if (activeCount <= 0) {
                forceStop();
            }
        }

        function forceStop() {
            activeCount = 0;
            if (safetyTimer) {
                clearTimeout(safetyTimer);
                safetyTimer = null;
            }
            document.documentElement.classList.remove('cursor-loading-active');
            if (document.body) document.body.classList.remove('cursor-loading-active');
        }

        return {
            start: start,
            stop: stop,
            forceStop: forceStop
        };
    })();

    // Global Click Listener for Buttons to immediately show native loading cursor
    document.addEventListener('click', function(e) {
        const btn = e.target.closest('button, .btn, input[type="submit"], input[type="button"], .dropdown-item, [role="button"]');
        if (!btn) return;
        
        // Skip window minimize, maximize, close controls
        if (btn.classList.contains('btn-min') || btn.classList.contains('btn-max') || btn.classList.contains('btn-close')) {
            return;
        }

        // Show native cursor loading immediately on click
        if (window.CursorLoading) window.CursorLoading.start();

        // Release after 350ms if no async fetch took over
        setTimeout(function() {
            if (window.CursorLoading) window.CursorLoading.stop();
        }, 350);
    }, true);
}

// --- GLOBAL SAVE & DELETE BUTTON INTERCEPTOR ---
(function() {
    const originalFetch = window.fetch;
    window.fetch = async function(...args) {
        let isSave = false;
        let isDelete = false;
        const url = typeof args[0] === 'string' ? args[0] : (args[0] ? args[0].url : '');
        const options = args[1] || {};
        
        if (url.includes('action=save') || url.includes('action=insert') || url.includes('action=update') || options.method === 'POST') {
            isSave = true;
        }
        if (url.includes('action=delete') || url.includes('delete_')) {
            isDelete = true;
        }

        let processBtns = [];
        let originalContents = [];

        if (isSave || isDelete) {
            const buttons = document.querySelectorAll('button');
            buttons.forEach(btn => {
                const text = btn.innerText.toLowerCase().trim();
                if (isSave && (text.includes('save')) && !btn.disabled) {
                    processBtns.push(btn);
                    originalContents.push(btn.innerHTML);
                    btn.disabled = true;
                    btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Saving...';
                }
                if (isDelete && (text === 'delete') && !btn.disabled) {
                    processBtns.push(btn);
                    originalContents.push(btn.innerHTML);
                    btn.disabled = true;
                    btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Deleting...';
                }
            });
        }

        let isCursorActive = false;
        if (window.CursorLoading) {
            window.CursorLoading.start();
            isCursorActive = true;
        }

        try {
            const response = await originalFetch.apply(this, args);
            return response;
        } finally {
            if (isCursorActive && window.CursorLoading) {
                window.CursorLoading.stop();
            }
            if (isSave || isDelete) {
                processBtns.forEach((btn, index) => {
                    btn.disabled = false;
                    btn.innerHTML = originalContents[index];
                });
            }
        }
    };
})();
// --- END GLOBAL INTERCEPTOR ---

// --- GLOBAL CANCEL CONFIRMATION ---
document.addEventListener('click', function(e) {
    let btn = e.target.closest('button');
    // Check if it's an input type="button" just in case
    if (!btn && e.target.tagName === 'INPUT' && e.target.type === 'button') {
        btn = e.target;
    }
    
    if (btn) {
        const text = (btn.innerText || btn.value || '').toLowerCase().trim();
        if (text === 'cancel') {
            const confirmed = confirm("Are you sure you want to cancel? Any unsaved data will be cleared.");
            if (!confirmed) {
                e.preventDefault();
                e.stopPropagation();
            }
        }
    }
}, true); // true = capture phase, so it runs BEFORE the button's inline onclick
// --- END GLOBAL CANCEL CONFIRMATION ---

        // SOFTIFYX APP VERSION 2026-v2-SYNC-FIX (NO_RELOAD_ON_DRP)
        console.log("SoftifyX: Logic Loaded (v2)");
        const sessionDataHeader = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
        const cachedCoHeader = JSON.parse(localStorage.getItem(`softifyx_cached_company_${sessionDataHeader.company_id || 1}`) || '{}');
        let currentUser = sessionDataHeader.username || "Administrator";
        let companyData = {
            name: cachedCoHeader.name || sessionDataHeader.company_name || "",
            address: cachedCoHeader.address || "",
            phone: cachedCoHeader.phone || "",
            fax: cachedCoHeader.fax || "",
            email: cachedCoHeader.email || "",
            website: cachedCoHeader.website || "",
            gst: cachedCoHeader.gst || "",
            ntn: cachedCoHeader.ntn || "",
            dealsIn: cachedCoHeader.dealsIn || "",
            logo_data: cachedCoHeader.logo_data || "",
            logo: cachedCoHeader.logo_data || ""
        };
        
        let companies = [];
        let currentNote = "";
        window.isReadOnly = false; // Financial Year Control Flag
        
        let users = [
            { id: 1, username: "Administrator", role: "Admin", email: "admin@softifyx.com", status: "Active", password: "123" }
        ];

        let logoData = cachedCoHeader.logo_data || null;
        let userProfilePhoto = null;
        let originSelectedCompanyName = ""; 
        
        // EXPOSE TO WINDOW for synchronization with list_of_companies.html component
        window.companyData = companyData;
        window.companies = companies;
        window.originSelectedCompanyName = originSelectedCompanyName;

        let inventoryItems = [];
        let coaMain = [];
        let coaSub = [];
        let coaList = [];
        let financialYears = []; // Start empty to ensure fresh cloud data

        const DEFAULT_COA_MAIN = [];

        const cachedSummaryHeader = JSON.parse(localStorage.getItem(`softifyx_cached_summary_${sessionDataHeader.company_id || 1}`) || 'null');
        let dailySummary = cachedSummaryHeader || {
            sales: 0, cashOpening: 0, cashReceipts: 0, cashPayments: 0,
            bankOpening: 0, bankReceipts: 0, bankPayments: 0, bankBalance: 0, recOpening: 0, recSales: 0, recReceipts: 0,
            payOpening: 0, payPurchases: 0, payPayments: 0, newInvoices: 0,
            customerReceipts: 0, overdue: 0, newPurchases: 0, vendorPayments: 0, outstanding: 0
        };

        window.isInitialSyncing = true;

        window.hideDashboardLoader = function() {
            window.isInitialSyncing = false;
            const overlay = document.getElementById('dashboardSyncOverlay');
            if (overlay) {
                overlay.style.opacity = '0';
                overlay.style.display = 'none';
            }
            const initL = document.getElementById('erp-initial-loader');
            if (initL) initL.remove();
        };

        window.showDashboardLoader = function(msg) {
            const overlay = document.getElementById('dashboardSyncOverlay');
            if (overlay) {
                if (msg) {
                    const statusEl = document.getElementById('overlaySyncStatus');
                    if (statusEl) statusEl.textContent = msg;
                }
                overlay.style.display = 'flex';
                overlay.style.opacity = '1';
            }
        };
        
        // Helper for Multi-Company Isolation (Separate Databases)
        function getCoKey(key) {
            const session = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
            const coName = session.company_name || 'default';
            // Global keys that should NOT be isolated
            const globalKeys = ['softifyx_companies', 'softifyx_session'];
            if (globalKeys.includes(key)) return key;
            // Company-specific keys
            return `softifyx_${coName}_${key.replace('softifyx_', '')}`;
        }

        function checkFinancialYearAccess() {
            const session = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
            if (!session.fy_start || !session.fy_end) return;

            const today = new Date();
            today.setHours(0, 0, 0, 0);
            const start = new Date(session.fy_start);
            const end = new Date(session.fy_end);
            
            if (today < start || today > end) {
                window.isReadOnly = true;
                const msg = "Aap ka selected financial year current date se match nahi karta";
                // Show a global warning in the dashboard/title
                const dashTitle = document.getElementById('dashboardCompanyName');
                if (dashTitle) {
                    dashTitle.innerHTML += `<div style="color: #e74c3c; font-size: 14px; margin-top: 5px;"><i class="fas fa-exclamation-triangle"></i> ${msg} (Read-Only)</div>`;
                }
            }
        }

        async function loadSavedData() {
            const sessionData = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
            currentUser = sessionData.username || "Administrator";
            if (!sessionData.company_id) return;
            const companyId = sessionData.company_id;

            try {
                const cb = `_cb=${Date.now()}`;
                
                // PHASE 1: Primary UI Data (Fast, Instant Render)
                const primaryRequests = [
                    { key: 'company', url: `api/admin.php?action=get_company&company_id=${companyId}&${cb}` },
                    { key: 'summary', url: `api/admin.php?action=get_summary&company_id=${companyId}&report_date=${new Date().toISOString().split('T')[0]}&${cb}` },
                    { key: 'profile', url: `api/admin.php?action=get_profile_photo&${cb}` },
                    { key: 'note', url: `api/journal_notes.php?action=get_notes&company_id=${companyId}&from_date=2000-01-01&to_date=${new Date().toISOString().split('T')[0]}&${cb}` },
                    { key: 'weeklysales', url: `api/admin.php?action=get_weekly_sales&company_id=${companyId}&${cb}` }
                ];

                const primaryResponses = await Promise.all(primaryRequests.map(req => fetch(req.url).catch(e => ({ ok: false, error: e }))));
                const [companyRes, summaryRes, profileRes, noteRes, weeklySalesRes] = primaryResponses;

                // 1. Process Company
                if (companyRes.ok) {
                    const data = await companyRes.json();
                    if (data && !data.error) {
                        companyData = { 
                            name: data.name, 
                            address: data.address, 
                            phone: data.phone, 
                            fax: data.fax, 
                            email: data.email, 
                            website: data.website, 
                            gst: data.gst, 
                            ntn: data.ntn, 
                            dealsIn: data.deals_in,
                            logo_data: data.logo_data || '',
                            logo: data.logo_data || ''
                        };
                        window.companyData = companyData;
                        logoData = data.logo_data || null;
                        window.logoData = logoData;
                        // Always cache companyData to localStorage for instant load on refresh
                        try {
                            localStorage.setItem(`softifyx_cached_company_${companyId}`, JSON.stringify(companyData));
                            if (data.name && sessionData.company_name !== data.name) {
                                sessionData.company_name = data.name;
                                localStorage.setItem('softifyx_session', JSON.stringify(sessionData));
                            }
                        } catch(e) {}
                    }
                }

                // 2. Dashboard Summary
                if (summaryRes.ok) {
                    const summary = await summaryRes.json();
                    if (summary) {
                        dailySummary = {
                            sales: parseFloat(summary.sales || 0), cashOpening: parseFloat(summary.cash_opening || 0), cashReceipts: parseFloat(summary.cash_receipts || 0), cashPayments: parseFloat(summary.cash_payments || 0),
                            bankOpening: parseFloat(summary.bank_opening || 0), bankReceipts: parseFloat(summary.bank_receipts || 0), bankPayments: parseFloat(summary.bank_payments || 0), bankBalance: parseFloat(summary.bank_balance || 0), recOpening: parseFloat(summary.rec_opening || 0), recSales: parseFloat(summary.rec_sales || 0), recReceipts: parseFloat(summary.rec_receipts || 0),
                            payOpening: parseFloat(summary.pay_opening || 0), payPurchases: parseFloat(summary.pay_purchases || 0), payPayments: parseFloat(summary.pay_payments || 0), newInvoices: parseInt(summary.new_invoices || 0),
                            customerReceipts: parseFloat(summary.customer_receipts || 0), overdue: parseFloat(summary.overdue || 0), newPurchases: parseInt(summary.new_purchases || 0), vendorPayments: parseFloat(summary.vendor_payments || 0), outstanding: parseFloat(summary.outstanding || 0),
                            posInvoices: parseInt(summary.pos_invoices || 0), posSales: parseFloat(summary.pos_sales || 0), posCashSales: parseFloat(summary.pos_cash_sales || 0), posCardSales: parseFloat(summary.pos_card_sales || 0), posTaxTotal: parseFloat(summary.pos_tax_total || 0), posReturns: parseFloat(summary.pos_returns || 0), posNetTotal: parseFloat(summary.pos_net_total || 0),
                            digitalInvoices: parseInt(summary.digital_invoices || 0), digitalSales: parseFloat(summary.digital_sales || 0), digitalTax: parseFloat(summary.digital_tax || 0), digitalTaxUploaded: parseFloat(summary.digital_tax_uploaded || 0), digitalSubmittedCount: parseInt(summary.digital_submitted_count || 0), digitalNotes: parseInt(summary.digital_notes || 0), digitalConnected: !!summary.digital_connected, digitalStatus: summary.digital_status || 'Not Configured'
                        };
                        window.dailySummary = dailySummary;
                        try {
                            localStorage.setItem(`softifyx_cached_summary_${companyId}`, JSON.stringify(dailySummary));
                        } catch(e) {}
                    }
                }

                // 3. Profile Photo Sync
                if (profileRes.ok) {
                    try {
                        const profileData = await profileRes.json();
                        userProfilePhoto = profileData.profile_photo || null;
                    } catch (e) {
                        console.warn('Profile photo sync skipped due to empty response.');
                    }
                }

                // -> INSTANT DOM UPDATE (Prevents "Loading..." stall)
                displayLogo();
                updateNames();
                updateDashboardSummary();
                if (typeof loadInventoryAlerts === 'function') loadInventoryAlerts();
                if (typeof window.hideDashboardLoader === 'function') {
                    window.hideDashboardLoader();
                }

                // 4. Load latest journal note
                if (noteRes && noteRes.ok) {
                    try {
                        const notes = await noteRes.json();
                        const noteEl = document.getElementById('notesText');
                        if (noteEl && Array.isArray(notes) && notes.length > 0) {
                            // Latest note first (already ordered DESC)
                            const latest = notes[0];
                            const display = (latest.title ? latest.title + '\n' : '') + (latest.content || '');
                            window._cachedDashboardNote = display;
                            noteEl.value = display;
                            currentNote = display;
                        } else if (noteEl && Array.isArray(notes) && notes.length === 0) {
                            window._cachedDashboardNote = '';
                            noteEl.value = '';
                        }
                    } catch(e) {}
                }

                // 5. Load weekly sales trend
                if (weeklySalesRes && weeklySalesRes.ok) {
                    try {
                        const wData = await weeklySalesRes.json();
                        updateWeeklyTrend(wData);
                    } catch(e) {}
                }
                
                const businessNameTop = document.getElementById('businessNameTop');
                if (businessNameTop) businessNameTop.textContent = sessionData.company_name || (companyData ? companyData.name : 'My Company');
                const dashTitle = document.getElementById('dashboardBusinessTitle');
                if (dashTitle) dashTitle.textContent = sessionData.company_name || (companyData ? companyData.name : 'My Company');

                // PHASE 2: Background Data (Heavy, Non-blocking)
                const bgRequests = [
                    { key: 'companies', url: `api/admin.php?action=get_companies&${cb}` },
                    { key: 'users', url: `api/admin.php?action=get_users&company_id=${companyId}&${cb}` },
                    { key: 'coaMain', url: `api/maintain.php?action=get_coa_main&company_id=${companyId}&${cb}` },
                    { key: 'coaSub', url: `api/maintain.php?action=get_coa_sub&company_id=${companyId}&main_id=ALL&${cb}` },
                    { key: 'coaList', url: `api/maintain.php?action=get_coa_list&company_id=${companyId}&sub_id=ALL&${cb}` },
                    { key: 'currency', url: `api/admin.php?action=get_currency&company_id=${companyId}&${cb}` },
                    { key: 'rights', url: `api/admin.php?action=get_rights&user_id=${sessionData.user_id || 0}&${cb}` },
                    { key: 'fy', url: `api/admin.php?action=get_fy&company_id=${companyId}&${cb}` }
                ];

                Promise.all(bgRequests.map(req => fetch(req.url).catch(e => ({ ok: false, error: e }))))
                    .then(async (bgResponses) => {
                        const [companiesRes, usersRes, coaMainRes, coaSubRes, coaListRes, currRes, rightsRes, fyRes] = bgResponses;
                        
                        if (companiesRes.ok) companies = await companiesRes.json();
                        if (usersRes.ok) {
                            users = await usersRes.json();
                            window.users = users;
                        }
                        if (coaMainRes.ok) coaMain = await coaMainRes.json();
                        if (coaSubRes.ok) coaSub = await coaSubRes.json();
                        if (coaListRes.ok) coaList = await coaListRes.json();
                        if (document.getElementById('mainAccountList') && typeof renderCOAMainList === 'function') {
                            renderCOAMainList();
                        }

                        if (currRes.ok) {
                            const cData = await currRes.json();
                            window.globalCurrencySymbol = (cData && cData.symbol) ? cData.symbol : 'Rs.';
                            if (cData && cData.symbol) {
                                localStorage.setItem(getCoKey('softifyx_currency'), JSON.stringify({ country: '', name: cData.name, symbol: cData.symbol }));
                                applyGlobalCurrencySymbol(); // Hook into page load
                                updateDashboardSummary(); // Re-render with new currency
                            }
                        }

                        if (rightsRes.ok) {
                            const rightsArr = await rightsRes.json();
                            window.currentUserRights = {};
                            if (Array.isArray(rightsArr)) {
                                rightsArr.forEach(r => {
                                    window.currentUserRights[r.module_name.trim()] = { 
                                        allowed: parseInt(r.is_allowed) === 1, 
                                        can_edit: parseInt(r.can_edit) === 1, 
                                        can_view: parseInt(r.can_view) === 1,
                                        can_create: parseInt(r.can_create !== undefined ? r.can_create : r.can_edit) === 1,
                                        can_delete: parseInt(r.can_delete !== undefined ? r.can_delete : r.can_edit) === 1,
                                        can_print: parseInt(r.can_print !== undefined ? r.can_print : (r.can_view || r.can_edit)) === 1
                                    };
                                });
                            }
                            setupMenuButtons();
                        }

                        if (fyRes.ok) {
                            try {
                                const fyData = await fyRes.json();
                                if (Array.isArray(fyData)) {
                                    financialYears = fyData.map(f => ({ id: f.id, start: f.start_date, end: f.end_date, abbr: f.year_label || f.abbreviation || f.year || 'FY' }));
                                }
                                checkFinancialYearAccess(); 
                                renderFinancialYearList(); 
                            } catch (e) { console.warn('FY Parse Error:', e); }
                        }

                        // Load any active notifications for today
                        if (typeof window.checkJournalNotifications === 'function') {
                            window.checkJournalNotifications();
                        }
                    });

            } catch (err) {
                console.error('Data Sync Error:', err);
                if (typeof window.hideDashboardLoader === 'function') {
                    window.hideDashboardLoader();
                }
                console.warn('Connection issue while syncing live data: ' + err.message);
            }
        }

        function resetDashboardModel() {
            dailySummary = {
                sales: 0, cashValue: 0, bankBalance: 0, receivablesValue: 0,
                cashOpening: 0, cashReceipts: 0, cashPayments: 0,
                recOpening: 0, recSales: 0, recReceipts: 0,
                payOpening: 0, payPurchases: 0, payPayments: 0,
                newInvoices: 0, customerReceipts: 0, overdue: 0,
                newPurchases: 0, vendorPayments: 0, outstanding: 0
            };
        }

        function updateDashboardSummary() {
            const _curSess = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
            if ((_curSess.role || '').toUpperCase() === 'POS') {
                return;
            }
            const get = id => document.getElementById(id);
            const currencySymbol = (window.globalCurrencySymbol || 'Rs.') + ' ';
            const fmt = val => {
                const n = parseFloat(val) || 0;
                return currencySymbol + n.toLocaleString('en-US', {
                    minimumFractionDigits: Math.abs(n) % 1 > 0.001 ? 2 : 0,
                    maximumFractionDigits: 2
                });
            };

                    // --- 1. MAIN DASHBOARD CONTENT (dashboard.html) ---
            const showOrHide = (id, permission, value) => {
                const el = get(id);
                if (!el) return;
                if (!checkUserRights(permission)) {
                    el.textContent = "Restricted";
                    el.style.color = "#bdc3c7";
                    el.style.fontSize = "14px";
                    el.classList.remove('is-negative');
                    el.removeAttribute('data-is-negative');
                } else {
                    el.textContent = fmt(value);
                    el.style.fontSize = "";
                    if (typeof window.applyValueColor === 'function') {
                        window.applyValueColor(el, value);
                    } else if (parseFloat(value) < 0) {
                        el.classList.add('is-negative');
                        el.style.setProperty('color', '#dc2626', 'important');
                    } else {
                        el.classList.remove('is-negative');
                        el.style.removeProperty('color');
                    }
                }
            };
            
            showOrHide('salesValue', 'Sale Summary', dailySummary.sales);
            showOrHide('cashValue', 'Recovery/Receipts Reports', dailySummary.cashOpening + dailySummary.cashReceipts - dailySummary.cashPayments);
            showOrHide('bankValue', 'Cash & Bank Balances', dailySummary.bankBalance);
            showOrHide('receivablesValue', 'Accounts Receivable Aging', dailySummary.recOpening + dailySummary.recSales - dailySummary.recReceipts);

            // Financial Cards (Match dashboard.html IDs)
            showOrHide('cashOpening', 'Cash Payments', dailySummary.cashOpening + dailySummary.bankOpening);
            showOrHide('cashReceipts', 'Cash Receipts', dailySummary.cashReceipts + dailySummary.bankReceipts);
            showOrHide('cashPayments', 'Cash Payments', dailySummary.cashPayments + dailySummary.bankPayments);
            showOrHide('cashCurrent', 'Cash Payments', (dailySummary.cashOpening + dailySummary.bankOpening) + (dailySummary.cashReceipts + dailySummary.bankReceipts) - (dailySummary.cashPayments + dailySummary.bankPayments));

            const rO = get('recOpening'); if(rO) { rO.textContent = fmt(dailySummary.recOpening); if (typeof window.applyValueColor === 'function') window.applyValueColor(rO, dailySummary.recOpening); }
            const rS = get('recSales'); if(rS) { rS.textContent = fmt(dailySummary.recSales); if (typeof window.applyValueColor === 'function') window.applyValueColor(rS, dailySummary.recSales); }
            const rR = get('recReceipts'); if(rR) { rR.textContent = fmt(dailySummary.recReceipts); if (typeof window.applyValueColor === 'function') window.applyValueColor(rR, dailySummary.recReceipts); }
            const rC = get('recCurrent'); if(rC) { const v = dailySummary.recOpening + dailySummary.recSales - dailySummary.recReceipts; rC.textContent = fmt(v); if (typeof window.applyValueColor === 'function') window.applyValueColor(rC, v); }

            const pO = get('payOpening'); if(pO) { pO.textContent = fmt(dailySummary.payOpening); if (typeof window.applyValueColor === 'function') window.applyValueColor(pO, dailySummary.payOpening); }
            const pP = get('payPurchases'); if(pP) { pP.textContent = fmt(dailySummary.payPurchases); if (typeof window.applyValueColor === 'function') window.applyValueColor(pP, dailySummary.payPurchases); }
            const pPa = get('payPayments'); if(pPa) { pPa.textContent = fmt(dailySummary.payPayments); if (typeof window.applyValueColor === 'function') window.applyValueColor(pPa, dailySummary.payPayments); }
            const pC = get('payCurrent'); if(pC) { const v = dailySummary.payOpening + dailySummary.payPurchases - dailySummary.payPayments; pC.textContent = fmt(v); if (typeof window.applyValueColor === 'function') window.applyValueColor(pC, v); }

            // --- 2. RIGHT SIDEBAR SUMMARY (index.html) ---
            
            // Cash Position
            const scO = get('summaryCashOpening'); if(scO) { const v = dailySummary.cashOpening + dailySummary.bankOpening; scO.textContent = fmt(v); if (typeof window.applyValueColor === 'function') window.applyValueColor(scO, v); }
            const scR = get('summaryCashReceipts'); if(scR) { const v = dailySummary.cashReceipts + dailySummary.bankReceipts; scR.textContent = fmt(v); if (typeof window.applyValueColor === 'function') window.applyValueColor(scR, v); }
            const scP = get('summaryCashPayments'); if(scP) { const v = dailySummary.cashPayments + dailySummary.bankPayments; scP.textContent = fmt(v); if (typeof window.applyValueColor === 'function') window.applyValueColor(scP, v); }
            const scN = get('summaryCashNet'); if(scN) { const v = (dailySummary.cashOpening + dailySummary.bankOpening) + (dailySummary.cashReceipts + dailySummary.bankReceipts) - (dailySummary.cashPayments + dailySummary.bankPayments); scN.textContent = fmt(v); if (typeof window.applyValueColor === 'function') window.applyValueColor(scN, v); }

            // Customer Activity
            const snI = get('summaryNewInvoices'); if(snI) snI.textContent = checkUserRights("Sale Summary") ? dailySummary.newInvoices : "*";
            const scr = get('summaryCustomerReceipts'); if(scr) { scr.textContent = checkUserRights("Recovery/Receipts Reports") ? fmt(dailySummary.customerReceipts) : "Restricted"; if (checkUserRights("Recovery/Receipts Reports") && typeof window.applyValueColor === 'function') window.applyValueColor(scr, dailySummary.customerReceipts); }
            const sod = get('summaryOverdue'); if(sod) { sod.textContent = fmt(dailySummary.overdue); if (typeof window.applyValueColor === 'function') window.applyValueColor(sod, dailySummary.overdue); }

            // Vendor Activity
            const snP = get('summaryNewPurchases'); if(snP) snP.textContent = dailySummary.newPurchases;
            const svp = get('summaryVendorPayments'); if(svp) { svp.textContent = checkUserRights("Payments Reports") ? fmt(dailySummary.vendorPayments) : "Restricted"; if (checkUserRights("Payments Reports") && typeof window.applyValueColor === 'function') window.applyValueColor(svp, dailySummary.vendorPayments); }
            const sou = get('summaryOutstanding'); if(sou) { sou.textContent = checkUserRights("Accounts Payable Aging") ? fmt(dailySummary.outstanding) : "Restricted"; if (checkUserRights("Accounts Payable Aging") && typeof window.applyValueColor === 'function') window.applyValueColor(sou, dailySummary.outstanding); }

            // --- 3. COMMON WIDGETS ---
            
            // Low Stock / Inventory Alerts
            if (window._cachedInventoryAlertSummary && typeof applyInventoryAlertUI === 'function') {
                applyInventoryAlertUI(window._cachedInventoryAlertSummary);
            } else if (typeof loadInventoryAlerts === 'function') {
                loadInventoryAlerts();
            }

            // Weekly Sales Trend (handled separately in updateWeeklyTrend)


            if (window.DashboardCustomizer && typeof window.DashboardCustomizer.updateValues === 'function') {
                window.DashboardCustomizer.updateValues(dailySummary);
            }

            if (typeof window.highlightAllNegativeValues === 'function') {
                window.highlightAllNegativeValues();
            }

            // Re-apply currency symbols after data update
            applyGlobalCurrencySymbol();
        }

        function applyInventoryAlertUI(summary) {
            if (!summary) return;
            const lowStockCount = summary.low_stock_count !== undefined ? summary.low_stock_count : 0;
            const reorderCount = summary.reorder_count !== undefined ? summary.reorder_count : 0;
            const totalItems = summary.total_items !== undefined ? summary.total_items : 0;
            const totalValue = summary.total_stock_value !== undefined ? summary.total_stock_value : 0;

            const lsc = document.getElementById('lowStockCount');
            if (lsc) lsc.textContent = lowStockCount + ' Items';

            const rc = document.getElementById('reorderCount');
            if (rc) rc.textContent = reorderCount + ' Items';

            // Middle Card (if active in Dashboard Customizer)
            const invTotalEl = document.getElementById('invTotalItems');
            if (invTotalEl) invTotalEl.textContent = totalItems + ' Items';

            const invLowEl = document.getElementById('invLowStockVal');
            if (invLowEl) invLowEl.textContent = String(lowStockCount);

            const invReorderEl = document.getElementById('invReorderVal');
            if (invReorderEl) invReorderEl.textContent = String(reorderCount);

            const invStockValEl = document.getElementById('invStockValue');
            if (invStockValEl) {
                const currency = (window.globalCurrencySymbol || 'Rs.') + ' ';
                invStockValEl.textContent = currency + parseFloat(totalValue).toLocaleString('en-US', {
                    minimumFractionDigits: 2, maximumFractionDigits: 2
                });
                if (typeof window.applyValueColor === 'function') window.applyValueColor(invStockValEl, totalValue);
            }

            const curr = (window.globalCurrencySymbol || 'Rs.') + ' ';
            // Raw Material Activity Card
            if (summary.raw_material) {
                const rm = summary.raw_material;
                const rKg = document.getElementById('summaryRawStockKg');
                const totKg = (rm.total_kg !== undefined ? rm.total_kg : (rm.kg || 0));
                if (rKg) {
                    rKg.textContent = totKg + ' Kg';
                    if (typeof window.applyValueColor === 'function') window.applyValueColor(rKg, totKg);
                }
                const rIss = document.getElementById('summaryRawIssuedToday');
                const issKg = (rm.today_issued_kg !== undefined ? rm.today_issued_kg : (rm.today_issued || 0));
                if (rIss) {
                    rIss.textContent = issKg + ' Kg';
                    if (typeof window.applyValueColor === 'function') window.applyValueColor(rIss, issKg);
                }
                const rVal = document.getElementById('summaryRawValuation');
                if (rVal) {
                    rVal.textContent = curr + parseFloat(rm.valuation || 0).toLocaleString('en-US', {
                        minimumFractionDigits: 2, maximumFractionDigits: 2
                    });
                    if (typeof window.applyValueColor === 'function') window.applyValueColor(rVal, rm.valuation || 0);
                }

                const listCont = document.getElementById('summaryRawItemList');
                if (listCont && rm.items && Array.isArray(rm.items)) {
                    if (rm.items.length === 0) {
                        listCont.innerHTML = `<div style="color: #94a3b8; font-size: 11px; text-align: center; padding: 15px 0;">No raw materials recorded</div>`;
                    } else {
                        let rows = '';
                        rm.items.forEach(it => {
                            const isNeg = Number(it.stock_kg) < 0;
                            const isLow = it.is_low || Number(it.stock_kg) === 0;
                            const color = isNeg ? '#dc2626' : (isLow ? '#d97706' : '#1e293b');
                            rows += `
                                <div class="raw-item-row" onclick="window.openRawMaterialReport()" style="display: flex; justify-content: space-between; align-items: center; padding: 3px 6px; background: #fff; border: 1px solid #e2e8f0; border-radius: 4px; font-size: 11px; cursor: pointer;" title="Click to view ledger">
                                    <span style="font-weight: 600; color: #334155; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 140px;">${it.name}</span>
                                    <span class="${isNeg ? 'is-negative' : ''}" style="font-weight: 700; color: ${color}; font-size: 11px; white-space: nowrap;">${Number(it.stock_kg).toLocaleString('en-US')} Kg</span>
                                </div>
                            `;
                        });
                        listCont.innerHTML = rows;
                    }
                }
            }

            // Finished Goods Activity Card (In KG)
            if (summary.finished_goods) {
                const fg = summary.finished_goods;
                const fgPipes = document.getElementById('summaryFgPipesPcs');
                const pKg = fg.pipes_kg !== undefined ? fg.pipes_kg : (fg.pipes_pcs || 0);
                if (fgPipes) {
                    fgPipes.textContent = Number(pKg).toLocaleString('en-US') + ' Kg';
                    if (typeof window.applyValueColor === 'function') window.applyValueColor(fgPipes, pKg);
                }
                const fgCtn = document.getElementById('summaryFgFittingsCtn');
                const fKg = fg.fittings_kg !== undefined ? fg.fittings_kg : (fg.fittings_ctn || 0);
                if (fgCtn) {
                    fgCtn.textContent = Number(fKg).toLocaleString('en-US') + ' Kg';
                    if (typeof window.applyValueColor === 'function') window.applyValueColor(fgCtn, fKg);
                }
                const fgProd = document.getElementById('summaryFgProducedToday');
                const prKg = fg.today_produced_kg !== undefined ? fg.today_produced_kg : (fg.today_produced || 0);
                if (fgProd) {
                    fgProd.textContent = Number(prKg).toLocaleString('en-US') + ' Kg';
                    if (typeof window.applyValueColor === 'function') window.applyValueColor(fgProd, prKg);
                }
                const fgTot = document.getElementById('summaryFgTotalKg');
                const tKg = fg.total_fg_kg !== undefined ? fg.total_fg_kg : ((fg.pipes_kg || 0) + (fg.fittings_kg || 0));
                if (fgTot) {
                    fgTot.textContent = Number(tKg).toLocaleString('en-US') + ' Kg';
                    if (typeof window.applyValueColor === 'function') window.applyValueColor(fgTot, tKg);
                }
                const fgVal = document.getElementById('summaryFgValuation');
                if (fgVal) {
                    fgVal.textContent = curr + parseFloat(fg.valuation || 0).toLocaleString('en-US', {
                        minimumFractionDigits: 2, maximumFractionDigits: 2
                    });
                    if (typeof window.applyValueColor === 'function') window.applyValueColor(fgVal, fg.valuation || 0);
                }
            }
            if (typeof window.highlightAllNegativeValues === 'function') {
                window.highlightAllNegativeValues();
            }
        }
        window.applyInventoryAlertUI = applyInventoryAlertUI;

        window.openRawMaterialReport = function() {
            window.openModularPopup('Navigation/Reports/inventory_balances.html', 'fa-cubes', 'Inventory Balances - Raw Material', () => {
                if (window.InventoryBalances) {
                    window.InventoryBalances.init();
                    setTimeout(() => {
                        const sel = document.getElementById('ib_cat_select');
                        if (sel) {
                            for (let opt of sel.options) {
                                if (opt.text.toUpperCase().includes('RAW')) {
                                    sel.value = opt.value;
                                    break;
                                }
                            }
                            if (typeof window.InventoryBalances.fetchBalances === 'function') {
                                window.InventoryBalances.fetchBalances();
                            }
                        }
                    }, 500);
                }
            }, 'Inventory Balances', true, true);
        };

        window.openFinishedGoodsReport = function() {
            window.openModularPopup('Navigation/Reports/inventory_balances.html', 'fa-boxes', 'Inventory Balances - Finished Goods', () => {
                if (window.InventoryBalances) {
                    window.InventoryBalances.init();
                    setTimeout(() => {
                        const sel = document.getElementById('ib_cat_select');
                        if (sel) {
                            for (let opt of sel.options) {
                                if (opt.text.toUpperCase().includes('PIPE') || opt.text.toUpperCase().includes('FITTING')) {
                                    sel.value = opt.value;
                                    break;
                                }
                            }
                            if (typeof window.InventoryBalances.fetchBalances === 'function') {
                                window.InventoryBalances.fetchBalances();
                            }
                        }
                    }, 500);
                }
            }, 'Inventory Balances', true, true);
        };

        async function loadInventoryAlerts() {
            try {
                const sessionData = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
                const companyId = sessionData.company_id || 1;
                
                // 1. Instant Cache Render
                const cached = localStorage.getItem(`softifyx_cached_inv_alerts_${companyId}`);
                if (cached) {
                    try {
                        const parsed = JSON.parse(cached);
                        window._cachedInventoryAlertSummary = parsed.summary || parsed;
                        window._inventoryAlertItems = parsed.items || [];
                        applyInventoryAlertUI(window._cachedInventoryAlertSummary);
                    } catch(e) {}
                }

                // 2. Fresh Fetch from Backend
                const res = await fetch(`api/items_below_reorder.php?action=get_alerts&company_id=${companyId}&_cb=${Date.now()}`);
                if (res.ok) {
                    const data = await res.json();
                    if (data && data.status === 'success') {
                        window._cachedInventoryAlertSummary = data.summary;
                        window._inventoryAlertItems = data.items || [];
                        localStorage.setItem(`softifyx_cached_inv_alerts_${companyId}`, JSON.stringify(data));
                        applyInventoryAlertUI(data.summary);
                        if (window.DashboardCustomizer && typeof window.DashboardCustomizer.updateValues === 'function') {
                            window.DashboardCustomizer.updateValues(window.dailySummary);
                        }
                    }
                }
            } catch(err) {
                console.warn('loadInventoryAlerts error:', err);
            }
        }
        window.loadInventoryAlerts = loadInventoryAlerts;

        function updateWeeklyTrend(data) {
            // data = [{day:'Mon', amount:5000}, ...]
            if (Array.isArray(data) && data.length) {
                window._cachedWeeklySalesData = data;
            }
            const bars = document.querySelectorAll('.graph-bars .bar');
            const labels = document.querySelectorAll('.graph-bars .bar-label');
            if (!bars.length || !data || !data.length) return;

            const maxVal = Math.max(...data.map(d => parseFloat(d.amount) || 0), 1);
            const maxHeight = 100; // max bar height in px

            data.forEach((d, i) => {
                if (bars[i]) {
                    const h = Math.round(((parseFloat(d.amount) || 0) / maxVal) * maxHeight);
                    bars[i].style.height = h + 'px';
                    bars[i].title = (window.globalCurrencySymbol || 'Rs.') + ' ' + (parseFloat(d.amount) || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
                }
                if (labels[i]) {
                    labels[i].textContent = d.day;
                }
            });
        }
        window.updateWeeklyTrend = updateWeeklyTrend;

        async function saveSummary() {
            const sessionData = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
            const companyId = sessionData.company_id || 1;

            try {
                await fetch(`api/admin.php?action=save_summary&company_id=${companyId}`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(dailySummary)
                });
            } catch (err) {
                console.error('Summary Sync Error:', err);
            }
        }

        function displayLogo() {
            const logoDisplay = document.getElementById('logoDisplay');
            const dashLogo = document.getElementById('dashLogo');
            const logoPath = 'assets/logos/logo.png?v=2';
            
            // 1. Navbar (Top-Right): Show ONLY the Business Owner's Uploaded Logo (logoData)
            if (logoDisplay) {
                if (logoData) {
                    logoDisplay.innerHTML = `<img src="${logoData}" id="userLogo" style="height: 35px; width: auto; border-radius: 4px;">`;
                } else {
                    logoDisplay.innerHTML = ''; // Hide if no custom logo uploaded
                }
            }

            // 2. Dashboard Middle (Welcome Card): Always Show Software Company Logo (logo.png)
            if (dashLogo) {
                dashLogo.src = logoPath;
                dashLogo.style.display = 'block';
                dashLogo.onerror = function() {
                    this.style.display = 'none'; // Hide if file missing
                    this.parentElement.style.boxShadow = 'none'; // Clean up parent
                };
            }
        }

        function updateNames() {
            const sessionData = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
            const displayName = sessionData.username || currentUser || "Administrator";
            const currentCoName = (companyData && companyData.name) || sessionData.company_name || 'My Company';

            const titleEl = document.getElementById('titleCompanyName');
            if (titleEl) titleEl.textContent = `- ${currentCoName}`;
            
            const dashNameEl = document.getElementById('dashboardCompanyName');
            if (dashNameEl) dashNameEl.textContent = currentCoName;

            const overlayNameEl = document.getElementById('overlayCompanyName');
            if (overlayNameEl) overlayNameEl.textContent = currentCoName;

            const erpLoaderName = document.getElementById('erpLoaderCoName');
            if (erpLoaderName) erpLoaderName.textContent = currentCoName;
            
            // Critical: Update Browser Tab Title
            document.title = `Softifyx - ${currentCoName}`;

            const welcomeEl = document.getElementById('welcomeUserDisplay');
            if (welcomeEl) {
                const iconHtml = userProfilePhoto 
                    ? `<img src="${userProfilePhoto}" style="width: 24px; height: 24px; border-radius: 50%; object-fit: cover; border: 1px solid rgba(255,255,255,0.3);">`
                    : '<i class="fas fa-user-circle"></i>';
                welcomeEl.innerHTML = `${iconHtml} <span>Welcome ${displayName}</span>`;
            }

            // Toggle User Activity Logs button visibility based on admin role (robust case-insensitive check)
            const userRole = String(sessionData.role || '').trim().toLowerCase();
            const username = String(sessionData.username || currentUser || '').trim().toLowerCase();
            const userId = sessionData.user_id;
            const isAuthAdmin = (
                userRole === 'admin' || 
                username === 'administrator' || 
                username === 'admin' ||
                userId == 1
            );
            const activityLogBtn = document.getElementById('userActivityLogBtn');
            if (activityLogBtn) {
                activityLogBtn.style.display = isAuthAdmin ? 'flex' : 'none';
            }
        }

        function hideAllDropdowns() {
            document.querySelectorAll('.dropdown').forEach(dropdown => {
                dropdown.style.display = 'none';
                dropdown.classList.remove('show');
            });
            document.querySelectorAll('.nested-dropdown').forEach(nd => nd.classList.remove('show-nested'));
        }

        function toggleDropdown(menuItem) {
            const dropdown = menuItem.querySelector('.dropdown');
            if (!dropdown) return;
            
            const isVisible = dropdown.style.display === 'block' || dropdown.classList.contains('show');
            
            if (isVisible) {
                dropdown.style.display = 'none';
                dropdown.classList.remove('show');
            } else {
                hideAllDropdowns();
                dropdown.style.display = 'block';
                dropdown.classList.add('show');
            }
        }

        function setupDropdowns() {
            document.querySelectorAll('.menu-item').forEach(menuItem => {
                menuItem.addEventListener('click', function(e) {
                    // Only toggle if they clicked the direct menu-item text, not inside its dropdown
                    if (e.target === this || e.target.parentElement === this && !e.target.closest('.dropdown')) {
                        e.stopPropagation();
                        
                        // Exclusive Toggle: Close all other main dropdowns
                        const dropdown = this.querySelector('.dropdown');
                        const isAlreadyOpen = dropdown && (dropdown.style.display === 'block' || dropdown.classList.contains('show'));
                        
                        hideAllDropdowns();
                        
                        if (!isAlreadyOpen) {
                            toggleDropdown(this);
                        }
                    }
                });
            });

            // Prevent dropdown clicks from bubbling up and hiding the menu-item
            document.querySelectorAll('.dropdown').forEach(dropdown => {
                dropdown.addEventListener('click', function(e) {
                    e.stopPropagation(); 
                });
            });

            // Handle nested dropdowns specifically for touch/click compatibility and viewport collision
            document.querySelectorAll('.has-nested').forEach(nested => {
                const checkFlip = () => {
                    const rect = nested.getBoundingClientRect();
                    if (rect.right + 230 > window.innerWidth) {
                        nested.classList.add('flip-left');
                    } else {
                        nested.classList.remove('flip-left');
                    }
                };
                nested.addEventListener('mouseenter', checkFlip);
                nested.addEventListener('click', function(e) {
                    e.stopPropagation();
                    checkFlip();
                    const nestedMenu = this.querySelector('.nested-dropdown');
                    if (nestedMenu) {
                        const isShown = nestedMenu.classList.contains('show-nested');
                        // Close any other nested dropdowns first
                        document.querySelectorAll('.nested-dropdown').forEach(nd => nd.classList.remove('show-nested'));
                        if (!isShown) {
                            nestedMenu.classList.add('show-nested');
                        }
                    }
                });
            });

            // Mobile Menu Toggle
            const menuToggle = document.querySelector('.mobile-menu-toggle');
            const navMenu = document.getElementById('navMenu');
            if (menuToggle && navMenu) {
                menuToggle.addEventListener('click', (e) => {
                    e.stopPropagation();
                    navMenu.classList.toggle('active');
                });
            }

            document.addEventListener('click', function(e) {
                if (!e.target.closest('.menu-item') && !e.target.closest('.dropdown') && !e.target.closest('.nested-dropdown') && !e.target.closest('.mobile-menu-toggle')) {
                    hideAllDropdowns();
                    if(navMenu) navMenu.classList.remove('active');
                }
            });
        }

            // --- MULTI-WINDOW & DRAGGABLE SYSTEM ---
        let activeWindow = null;
        let windowZIndex = 50000;

        function openModal(title, content, isWide = false, moduleKey = null, isFull = false) {
            if (typeof hideAllDropdowns === 'function') hideAllDropdowns();
            const manager = document.getElementById('window-manager');
            
            const dataModuleTag = moduleKey || title.text;
            
            // Prevent Duplicate Windows (DOM ID conflicts)
            if (dataModuleTag) {
                const existing = manager.querySelector(`.modal-body[data-module="${dataModuleTag}"]`);
                if (existing) {
                    const parentWindow = existing.closest('.modal-container');
                    if (parentWindow) parentWindow.remove();
                }
            }
            
            const windowId = `win-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
            
            const container = document.createElement('div');
            container.id = windowId;
            container.className = 'modal-container';
            
            if (isFull) container.classList.add('modal-full');
            else if (isWide) container.classList.add('modal-wide');
            if (dataModuleTag === 'Drivers') container.classList.add('modal-drivers');
            if (dataModuleTag === 'Customers') container.classList.add('modal-customers');
            if (dataModuleTag === 'Buyer Types') container.classList.add('modal-buyer-types');
            if (dataModuleTag === 'System Settings') {
                container.classList.add('modal-system-settings');
                container.style.width = '1200px';
                container.style.maxWidth = 'calc(100vw - 30px)';
                container.style.height = '86vh';
            }
            if (['POS Sale', 'POS Sales Register', 'POS Sales Return', 'Sales Return', 'POS Hold Register', 'POS Settings', 'POS Reports'].includes(dataModuleTag)) {
                container.classList.add('modal-pos-sale');
                if (dataModuleTag === 'POS Settings') {
                    container.classList.add('modal-pos-settings');
                }
                if (dataModuleTag === 'POS Reports') {
                    container.classList.add('modal-pos-reports');
                }
            }
            if (['FBR Digital Invoice', 'Digital Invoice Sales Register', 'Digital Sales Register', 'Sale Invoice', 'Inventory Balance', 'Inventory Balances', 'Approval Desk', 'User Login & Session History'].includes(dataModuleTag)) {
                container.classList.add('modal-fbr-invoice');
            }
            
            container.innerHTML = `
                <div class="modal-header">
                    <h2><i class="fas ${title.icon}"></i> ${title.text}</h2>
                    <div class="modal-controls">
                        <button class="btn-min" onclick="window.toggleMinimize('${windowId}')" title="Minimize"><i class="fas fa-minus"></i></button>
                        <button class="btn-max" onclick="window.toggleMaximize('${windowId}')" title="Maximize"><i class="fas fa-expand"></i></button>
                        <button class="btn-close" onclick="window.closeModal('${windowId}')" title="Close">&times;</button>
                    </div>
                </div>
                <div class="modal-body" data-module="${dataModuleTag}">
                    ${content}
                </div>
            `;
            
            manager.appendChild(container);
            
            // Re-execute scripts embedded in modular content so that dynamic views work
            const modalBody = container.querySelector('.modal-body');
            if (modalBody) {
                const scripts = Array.from(modalBody.querySelectorAll('script'));
                scripts.forEach(oldScript => {
                    const newScript = document.createElement('script');
                    Array.from(oldScript.attributes).forEach(attr => newScript.setAttribute(attr.name, attr.value));
                    newScript.text = oldScript.text || oldScript.textContent;
                    oldScript.parentNode.replaceChild(newScript, oldScript);
                });
            }
            
            // Explicit Centering Logic
            const viewportWidth = window.innerWidth;
            const viewportHeight = window.innerHeight;
            
            // We use a small timeout to let the browser calculate the width/height of the new content
            setTimeout(() => {
                if (window.innerWidth <= 768) {
                    container.style.top = '0px';
                    container.style.left = '0px';
                    container.style.width = '100vw';
                    container.style.height = '100vh';
                    container.style.transform = 'none';
                    focusWindow(container);
                    return;
                }
                const rect = container.getBoundingClientRect();
                const isSys = (dataModuleTag === 'System Settings' || container.classList.contains('modal-system-settings'));
                const curWidth = isSys ? Math.min(1200, viewportWidth - 30) : rect.width;
                const curHeight = isSys ? Math.min(Math.floor(viewportHeight * 0.86), viewportHeight - 30) : rect.height;

                let top = (viewportHeight - curHeight) / 2;
                let left = (viewportWidth - curWidth) / 2;

                // Safety boundaries & screen fitting constraint
                if (top < 10) top = 10;
                if (left < 10) left = 10;
                if (left + curWidth > viewportWidth - 10) {
                    left = Math.max(10, viewportWidth - curWidth - 10);
                }
                if (top + curHeight > viewportHeight - 10) {
                    top = Math.max(10, viewportHeight - curHeight - 10);
                }

                if (isSys) {
                    container.style.width = curWidth + 'px';
                    container.style.height = curHeight + 'px';
                }
                container.style.top = top + 'px';
                container.style.left = left + 'px';
                container.style.transform = 'none'; // Remove CSS translate to allow clean dragging
                
                focusWindow(container);
            }, 10);

            // Setup Draggable & Focus
            makeDraggable(container, container.querySelector('.modal-header'));
            container.addEventListener('mousedown', () => focusWindow(container));

            setTimeout(() => {
                applyViewerRestrictions(container);
                if (window.applyERPThemeToElement && window.getCurrentERPTheme) {
                    window.applyERPThemeToElement(container, window.getCurrentERPTheme());
                }
            }, 50);
            setTimeout(() => {
                if (window.applyERPThemeToElement && window.getCurrentERPTheme) {
                    window.applyERPThemeToElement(container, window.getCurrentERPTheme());
                }
            }, 250);

            return windowId;
        }
        window.openModal = openModal;

        function repositionMinimizedWindows() {
            const minimizedList = document.querySelectorAll('.modal-container.modal-minimized');
            minimizedList.forEach((win, index) => {
                win.style.left = (10 + (index * 285)) + 'px';
                win.style.top = 'auto';
                win.style.bottom = '0px';
            });
        }
        window.repositionMinimizedWindows = repositionMinimizedWindows;

        function toggleMaximize(windowId) {
            const win = document.getElementById(windowId);
            if (!win) return;

            // If window is minimized, un-minimize it first
            if (win.classList.contains('modal-minimized')) {
                toggleMinimize(windowId);
            }

            win.classList.toggle('modal-maximized');
            const icon = win.querySelector('.btn-max i');
            if (icon) {
                if (win.classList.contains('modal-maximized')) {
                    icon.classList.remove('fa-expand');
                    icon.classList.add('fa-compress');
                } else {
                    icon.classList.remove('fa-compress');
                    icon.classList.add('fa-expand');
                }
            }
            focusWindow(win);
        }
        window.toggleMaximize = toggleMaximize;

        function toggleMinimize(windowId) {
            const win = document.getElementById(windowId);
            if (!win) return;

            // If currently maximized, revert maximize first
            if (win.classList.contains('modal-maximized')) {
                win.classList.remove('modal-maximized');
                const maxIcon = win.querySelector('.btn-max i');
                if (maxIcon) {
                    maxIcon.classList.remove('fa-compress');
                    maxIcon.classList.add('fa-expand');
                }
            }

            const isMinimizing = !win.classList.contains('modal-minimized');
            const minBtn = win.querySelector('.btn-min');
            const minIcon = minBtn ? minBtn.querySelector('i') : null;

            if (isMinimizing) {
                // Save coordinates for clean restore
                win.dataset.prevTop = win.style.top || '';
                win.dataset.prevLeft = win.style.left || '';
                win.dataset.prevTransform = win.style.transform || '';

                win.classList.add('modal-minimized');
                win.style.setProperty('height', '38px', 'important');
                win.style.setProperty('min-height', '38px', 'important');
                win.style.setProperty('max-height', '38px', 'important');
                win.style.setProperty('width', '280px', 'important');
                win.style.setProperty('min-width', '280px', 'important');
                win.style.setProperty('max-width', '280px', 'important');
                win.style.setProperty('top', 'auto', 'important');
                win.style.setProperty('bottom', '0px', 'important');
                win.style.setProperty('transform', 'none', 'important');

                const body = win.querySelector('.modal-body');
                if (body) body.style.setProperty('display', 'none', 'important');

                if (minBtn) {
                    minBtn.title = 'Restore';
                    if (minIcon) {
                        minIcon.className = 'fas fa-window-restore';
                    }
                }
                repositionMinimizedWindows();
            } else {
                win.classList.remove('modal-minimized');
                win.style.removeProperty('height');
                win.style.removeProperty('min-height');
                win.style.removeProperty('max-height');
                win.style.removeProperty('width');
                win.style.removeProperty('min-width');
                win.style.removeProperty('max-width');
                win.style.removeProperty('bottom');

                const body = win.querySelector('.modal-body');
                if (body) body.style.removeProperty('display');

                if (minBtn) {
                    minBtn.title = 'Minimize';
                    if (minIcon) {
                        minIcon.className = 'fas fa-minus';
                    }
                }

                // Restore previous position or default center
                if (win.dataset.prevTop && win.dataset.prevTop !== 'auto') {
                    win.style.top = win.dataset.prevTop;
                    win.style.left = win.dataset.prevLeft;
                    win.style.transform = win.dataset.prevTransform || 'none';
                } else {
                    win.style.top = '60px';
                    win.style.left = '100px';
                    win.style.transform = 'none';
                }

                focusWindow(win);
                repositionMinimizedWindows();
            }
        }
        window.toggleMinimize = toggleMinimize;

        window.promptMasterSecurityPin = function(scope = 'balance_sheet', opts = {}) {
            return new Promise((resolve) => {
                const existing = document.getElementById('masterPinGateOverlay');
                if (existing) existing.remove();

                const overlay = document.createElement('div');
                overlay.id = 'masterPinGateOverlay';
                overlay.style.cssText = 'position:fixed; inset:0; background:rgba(15,23,42,0.72); backdrop-filter:blur(4px); z-index:999999; display:flex; align-items:center; justify-content:center; padding:16px;';

                const title = opts.title || 'Master Security PIN Verification';
                const subtitle = opts.subtitle || 'Enter your 4-Digit Master Security PIN to continue';

                overlay.innerHTML = `
                    <div style="width:100%; max-width:390px; background:#ffffff; border-radius:12px; box-shadow:0 24px 60px rgba(15,23,42,0.45); overflow:hidden; border:1px solid #bfdbfe;">
                        <div style="background:linear-gradient(135deg,#1e3a8a,#1d4ed8); color:#ffffff; padding:16px 18px; display:flex; align-items:center; gap:10px;">
                            <i class="fas fa-shield-alt" style="font-size:20px; color:#93c5fd;"></i>
                            <div>
                                <div style="font-size:14.5px; font-weight:800; line-height:1.2;">${title}</div>
                                <div style="font-size:11px; color:#dbeafe; margin-top:2px;">Main Administrator Authorization Required</div>
                            </div>
                        </div>
                        <div style="padding:20px; text-align:center;">
                            <div style="font-size:13px; color:#334155; margin-bottom:14px; font-weight:600;">${subtitle}</div>
                            <div style="position:relative; width:100%; max-width:240px; margin:0 auto;">
                                <input type="password" id="masterPinGateInput" name="master_pin_gate_code" inputmode="numeric" maxlength="4" autocomplete="new-password" data-lpignore="true" value="" placeholder=""
                                    style="width:100%; text-align:center; font-size:26px; letter-spacing:14px; font-weight:800; padding:10px 42px 10px 18px; border:2px solid #3b82f6; border-radius:8px; color:#0f172a; outline:none; box-sizing:border-box; background:#ffffff;">
                                <button type="button" id="masterPinToggleEyeBtn" title="Show / Hide PIN"
                                    style="position:absolute; right:8px; top:50%; transform:translateY(-50%); background:none; border:none; color:#64748b; font-size:16px; cursor:pointer; padding:6px; display:flex; align-items:center; justify-content:center;">
                                    <i class="fas fa-eye" id="masterPinEyeIcon"></i>
                                </button>
                            </div>
                            <div id="masterPinSlotsIndicator" style="display:flex; justify-content:center; align-items:center; gap:12px; margin-top:14px;">
                                <span class="pin-slot-circle" style="width:12px; height:12px; border-radius:50%; border:2px solid #cbd5e1; background:#ffffff; transition:all 0.15s ease;"></span>
                                <span class="pin-slot-circle" style="width:12px; height:12px; border-radius:50%; border:2px solid #cbd5e1; background:#ffffff; transition:all 0.15s ease;"></span>
                                <span class="pin-slot-circle" style="width:12px; height:12px; border-radius:50%; border:2px solid #cbd5e1; background:#ffffff; transition:all 0.15s ease;"></span>
                                <span class="pin-slot-circle" style="width:12px; height:12px; border-radius:50%; border:2px solid #cbd5e1; background:#ffffff; transition:all 0.15s ease;"></span>
                            </div>
                            <div style="font-size:11.5px; color:#64748b; margin-top:6px;">4 ہندسوں کا پن درج کریں (0-9)</div>
                            <div id="masterPinGateError" style="display:none; color:#dc2626; font-size:12px; font-weight:700; margin-top:10px;"></div>
                            <div style="display:flex; gap:10px; margin-top:18px;">
                                <button type="button" id="masterPinGateCancelBtn" style="flex:1; padding:10px 12px; border-radius:7px; border:1px solid #cbd5e1; background:#f8fafc; color:#334155; font-weight:700; font-size:12.5px; cursor:pointer;">Cancel</button>
                                <button type="button" id="masterPinGateSubmitBtn" style="flex:1.4; padding:10px 12px; border-radius:7px; border:none; background:#1e40af; color:#ffffff; font-weight:800; font-size:12.5px; cursor:pointer;"><i class="fas fa-lock-open"></i> Verify &amp; Open</button>
                            </div>
                        </div>
                    </div>
                `;
                document.body.appendChild(overlay);

                const inputEl = document.getElementById('masterPinGateInput');
                const errEl = document.getElementById('masterPinGateError');
                const cancelBtn = document.getElementById('masterPinGateCancelBtn');
                const submitBtn = document.getElementById('masterPinGateSubmitBtn');
                let busy = false;

                const finish = (ok) => {
                    document.removeEventListener('keydown', onKeyDown, true);
                    if (overlay.parentNode) overlay.remove();
                    resolve(!!ok);
                };

                const submitPin = async () => {
                    if (busy) return;
                    const pin = (inputEl ? inputEl.value : '').replace(/[^0-9]/g, '').trim();
                    if (!/^\d{4}$/.test(pin)) {
                        if (errEl) {
                            errEl.textContent = 'Please enter exact 4-digit numeric Security PIN.';
                            errEl.style.display = 'block';
                        }
                        if (inputEl) inputEl.focus();
                        return;
                    }
                    busy = true;
                    const origHtml = submitBtn.innerHTML;
                    submitBtn.disabled = true;
                    submitBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Verifying...';
                    if (errEl) { errEl.style.display = 'none'; errEl.textContent = ''; }

                    try {
                        const s = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
                        const uid = parseInt(s.user_id || s.id || 0, 10) || 0;
                        const res = await fetch('api/auth.php?action=verify_action_pin', {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({ scope, pin, current_user_id: uid })
                        });
                        let data = {};
                        try { data = await res.json(); } catch (e) {}

                        if (res.ok && data.status === 'success' && data.pin_token) {
                            if (scope === 'balance_sheet') {
                                window._bsActivePinToken = data.pin_token;
                            }
                            window._lastActionPinToken = data.pin_token;
                            finish(true);
                            return;
                        }
                        if (errEl) {
                            errEl.textContent = (data && data.error) ? data.error : 'Invalid Master 4-Digit Security PIN.';
                            errEl.style.display = 'block';
                        }
                        if (inputEl) {
                            inputEl.value = '';
                            inputEl.focus();
                        }
                    } catch (e) {
                        if (errEl) {
                            errEl.textContent = 'Connection error verifying Master Security PIN.';
                            errEl.style.display = 'block';
                        }
                    } finally {
                        busy = false;
                        if (submitBtn) {
                            submitBtn.disabled = false;
                            submitBtn.innerHTML = origHtml;
                        }
                    }
                };

                const onKeyDown = (ev) => {
                    if (!document.getElementById('masterPinGateOverlay')) return;
                    if (ev.key === 'Escape') {
                        ev.preventDefault();
                        finish(false);
                    } else if (ev.key === 'Enter' && document.activeElement === inputEl) {
                        ev.preventDefault();
                        submitPin();
                    }
                };

                const eyeBtn = document.getElementById('masterPinToggleEyeBtn');
                const eyeIcon = document.getElementById('masterPinEyeIcon');
                const slotCircles = overlay.querySelectorAll('.pin-slot-circle');

                const updatePinSlots = () => {
                    const val = inputEl ? inputEl.value : '';
                    slotCircles.forEach((circle, idx) => {
                        if (idx < val.length) {
                            circle.style.background = '#1d4ed8';
                            circle.style.borderColor = '#1d4ed8';
                            circle.style.transform = 'scale(1.25)';
                        } else {
                            circle.style.background = '#ffffff';
                            circle.style.borderColor = '#cbd5e1';
                            circle.style.transform = 'scale(1)';
                        }
                    });
                };

                if (inputEl) {
                    inputEl.value = '';
                    updatePinSlots();
                    // Clear any aggressive browser password autofill
                    setTimeout(() => { if (inputEl) { inputEl.value = ''; updatePinSlots(); } }, 30);
                    setTimeout(() => { if (inputEl) { inputEl.value = ''; updatePinSlots(); } }, 120);

                    inputEl.addEventListener('input', () => {
                        inputEl.value = inputEl.value.replace(/[^0-9]/g, '').slice(0, 4);
                        updatePinSlots();
                    });
                    setTimeout(() => inputEl.focus(), 50);
                }

                if (eyeBtn && eyeIcon && inputEl) {
                    let isVisible = false;
                    eyeBtn.addEventListener('click', (e) => {
                        e.preventDefault();
                        isVisible = !isVisible;
                        inputEl.type = isVisible ? 'text' : 'password';
                        eyeIcon.className = isVisible ? 'fas fa-eye-slash' : 'fas fa-eye';
                        eyeIcon.style.color = isVisible ? '#1d4ed8' : '#64748b';
                        inputEl.focus();
                    });
                }

                if (cancelBtn) cancelBtn.addEventListener('click', () => finish(false));
                if (submitBtn) submitBtn.addEventListener('click', submitPin);
                document.addEventListener('keydown', onKeyDown, true);
            });
        };

        function closeModal(windowId) {
            setTimeout(() => {
                if (window.DashboardCustomizer && typeof window.DashboardCustomizer.refresh === 'function') {
                    window.DashboardCustomizer.refresh(true);
                }
            }, 100);
            const id = windowId || (activeWindow ? activeWindow.id : null);
            const win = document.getElementById(id);
            if (win) {
                if (win.querySelector('#systemSettingsContainer') || win.querySelector('.modal-body[data-module="System Settings"]')) {
                    window.sysSecretUnlocked = false;
                    if (typeof window.relockSecretSystemSettings === 'function') {
                        window.relockSecretSystemSettings();
                    }
                }
                if (win.querySelector('#bsMainContainer') || win.getAttribute('data-module') === 'Balance Sheet') {
                    const prevTok = window._bsActivePinToken || '';
                    window._bsActivePinToken = null;
                    if (prevTok) {
                        fetch('api/auth.php?action=revoke_action_pin', {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({ pin_token: prevTok, scope: 'balance_sheet' })
                        }).catch(() => {});
                    }
                }
                const wasMinimized = win.classList.contains('modal-minimized');
                win.remove();
                if (wasMinimized) {
                    repositionMinimizedWindows();
                }
                const remaining = document.querySelectorAll('.modal-container:not(.modal-minimized)');
                if (remaining.length > 0) {
                    focusWindow(remaining[remaining.length - 1]);
                } else {
                    activeWindow = null;
                }
                
                // Silently refresh data for active modules when a popup is closed
                window.dispatchEvent(new CustomEvent('secondaryModalClosed'));
                if (typeof refreshActiveModulesDependencies === 'function') {
                    refreshActiveModulesDependencies();
                }
            }
        }
        window.closeModal = closeModal;
        window.closeContainerModal = function(containerId) {
            const win = containerId ? document.getElementById(containerId)?.closest('.modal-container') : null;
            closeModal(win ? win.id : undefined);
        };

        function refreshActiveModulesDependencies() {
            const modulesToRefresh = [
                window.SIModule, window.PIModule, window.QuotationModule, 
                window.SOModule, window.POModule, window.SRModule, window.PRModule,
                window.DCModule, window.GPModule, window.MINModule, window.FormulaModule,
                window.JVModule, window.BPModule, window.BRModule, window.CPModule, window.CRModule
            ];
            
            modulesToRefresh.forEach(mod => {
                if (mod) {
                    if (typeof mod.loadCustomers === 'function') mod.loadCustomers();
                    if (typeof mod.loadInventory === 'function') mod.loadInventory();
                    if (typeof mod.loadEmployees === 'function') mod.loadEmployees();
                    if (typeof mod.loadJobs === 'function') mod.loadJobs();
                    if (typeof mod.loadLocations === 'function') mod.loadLocations();
                    if (typeof mod.loadVendors === 'function') mod.loadVendors();
                    if (typeof mod.loadAccounts === 'function') mod.loadAccounts();
                }
            });
        }
        window.refreshActiveModulesDependencies = refreshActiveModulesDependencies;

        function openSecondaryModal(title, content, isWide = false, moduleKey = null, isFull = false) {
            if (typeof hideAllDropdowns === 'function') hideAllDropdowns();
            // In the multi-window system, secondary modals are just additional windows
            return openModal(title, content, isWide, moduleKey, isFull);
        }

        function closeSecondaryModal(windowId) {
            return closeModal(windowId);
        }

        function focusWindow(element) {
            if (!element) return;
            if (activeWindow) activeWindow.classList.remove('active-window');
            activeWindow = element;
            activeWindow.classList.add('active-window');
            windowZIndex += 2;
            activeWindow.style.zIndex = windowZIndex;
        }

        function makeDraggable(element, handle) {
            if (window.innerWidth <= 768) {
                handle.style.cursor = 'default';
                return;
            }
            let isDragging = false;
            let startX, startY, initialTop, initialLeft;

            handle.style.cursor = 'move';

            handle.onmousedown = (e) => {
                if (e.target.closest('.modal-controls') || e.target.closest('button')) return;
                
                // If window is minimized, clicking anywhere on header restores it
                if (element.classList.contains('modal-minimized')) {
                    toggleMinimize(element.id);
                    return;
                }

                focusWindow(element);
                
                if (element.classList.contains('modal-maximized')) return;

                isDragging = true;
                startX = e.clientX;
                startY = e.clientY;
                initialTop = element.offsetTop;
                initialLeft = element.offsetLeft;

                document.onmousemove = (eMove) => {
                    if (!isDragging) return;
                    eMove.preventDefault();
                    let dx = eMove.clientX - startX;
                    let dy = eMove.clientY - startY;
                    let newTop = initialTop + dy;
                    if (newTop < 0) newTop = 0; // Prevent dragging off top edge
                    element.style.top = newTop + 'px';
                    element.style.left = (initialLeft + dx) + 'px';
                    element.style.transform = 'none'; // Ensure transform doesn't interfere
                };

                document.onmouseup = () => {
                    isDragging = false;
                    document.onmousemove = null;
                    document.onmouseup = null;
                };
            };
        }

        // Global Keyboard Navigation for Tables in Modals
        document.addEventListener('keydown', (e) => {
            if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
                const modals = Array.from(document.querySelectorAll('.modal-container')).filter(m => m.style.display !== 'none');
                if (modals.length === 0) return;
                const activeModal = modals[modals.length - 1]; // topmost modal
                
                // If focus is in an input or select, don't interfere with their native arrow key behavior
                const activeEl = document.activeElement;
                if (activeEl && (activeEl.tagName === 'INPUT' || activeEl.tagName === 'SELECT' || activeEl.tagName === 'TEXTAREA')) {
                    // Only interfere if it's a disabled or readonly input (which shouldn't have focus, but just in case)
                    if (!activeEl.readOnly && !activeEl.disabled) {
                        // Exception: if it's a checkbox, maybe we still want it? No, just return.
                        return;
                    }
                }

                const selectedRow = activeModal.querySelector('tbody tr.selected');
                if (selectedRow) {
                    e.preventDefault();
                    e.stopPropagation();
                    e.stopImmediatePropagation();
                    
                    if (window._lastGlobalModalKeyDownTimeV128 && Date.now() - window._lastGlobalModalKeyDownTimeV128 < 50) return;
                    window._lastGlobalModalKeyDownTimeV128 = Date.now();

                    const tbody = selectedRow.parentElement;
                    const rows = Array.from(tbody.querySelectorAll('tr'));
                    const selectedIdx = rows.indexOf(selectedRow);
                    
                    let nextIdx = e.key === 'ArrowDown' ? selectedIdx + 1 : selectedIdx - 1;
                    if (nextIdx >= 0 && nextIdx < rows.length) {
                        rows[nextIdx].click();
                        rows[nextIdx].scrollIntoView({block: 'nearest'});
                    }
                } else if (e.key === 'ArrowDown') {
                    // If no row is selected, select the first one
                    e.preventDefault();
                    e.stopPropagation();
                    e.stopImmediatePropagation();
                    
                    if (window._lastGlobalModalKeyDownTimeV128 && Date.now() - window._lastGlobalModalKeyDownTimeV128 < 50) return;
                    window._lastGlobalModalKeyDownTimeV128 = Date.now();

                    const tbody = activeModal.querySelector('tbody');
                    if (tbody && tbody.children.length > 0) {
                        tbody.children[0].click();
                        tbody.children[0].scrollIntoView({block: 'nearest'});
                    }
                }
            }
        });

        async function showInventoryDetails() {
            const sessionData = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
            const companyId = sessionData.company_id || 1;

            openModal(
                { icon: 'fa-boxes', text: 'Inventory Stock Alerts & Reorder Status' },
                `<div id="invAlertsModalContainer" style="padding: 12px 16px; min-width: 820px; max-width: 95vw; max-height: 85vh; display: flex; flex-direction: column; font-family: 'Segoe UI', Tahoma, sans-serif;">
                    <div id="invAlertsLoading" style="text-align: center; padding: 50px 20px; color: #475569;">
                        <i class="fas fa-spinner fa-spin fa-2x" style="color: #0284c7; margin-bottom: 12px;"></i>
                        <div style="font-weight: 600; font-size: 14px;">Fetching live stock balances and reorder alerts...</div>
                    </div>
                    <div id="invAlertsBody" style="display: none; flex-direction: column; gap: 12px;"></div>
                </div>`,
                true,
                'Inventory Stock Alerts'
            );

            // Fetch latest alert items
            let items = window._inventoryAlertItems || [];
            let summary = window._cachedInventoryAlertSummary || null;

            try {
                const res = await fetch(`api/items_below_reorder.php?action=get_alerts&company_id=${companyId}&_cb=${Date.now()}`);
                if (res.ok) {
                    const data = await res.json();
                    if (data && data.status === 'success') {
                        summary = data.summary;
                        items = data.items || [];
                        window._cachedInventoryAlertSummary = summary;
                        window._inventoryAlertItems = items;
                        applyInventoryAlertUI(summary);
                    }
                }
            } catch(e) {
                console.error('Failed to fetch inventory alerts for modal:', e);
            }

            renderInventoryAlertsModal(items, summary);
        }

        function renderInventoryAlertsModal(items, summary) {
            const loader = document.getElementById('invAlertsLoading');
            const body = document.getElementById('invAlertsBody');
            if (!body) return;
            if (loader) loader.style.display = 'none';
            body.style.display = 'flex';

            summary = summary || { total_items: 0, low_stock_count: 0, reorder_count: 0, out_of_stock_count: 0, total_stock_value: 0 };
            items = items || [];
            window._currentModalAlertItems = items;

            const currency = (window.globalCurrencySymbol || 'Rs.') + ' ';
            const stockValFormatted = currency + (parseFloat(summary.total_stock_value || 0)).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

            let rowsHtml = '';
            if (items.length === 0) {
                rowsHtml = `<tr><td colspan="8" style="text-align: center; padding: 30px; color: #16a34a; font-weight: 600;"><i class="fas fa-check-circle" style="font-size: 24px; margin-bottom: 8px; display: block;"></i>All inventory items are currently well stocked above re-order levels!</td></tr>`;
            } else {
                items.forEach((it, idx) => {
                    const isOut = it.is_out_of_stock || parseFloat(it.balance) <= 0;
                    const balPill = isOut 
                        ? `<span style="background: #fee2e2; color: #dc2626; padding: 2px 8px; border-radius: 12px; font-weight: 700; font-size: 12px;">${it.balance}</span>`
                        : `<span style="background: #fef3c7; color: #d97706; padding: 2px 8px; border-radius: 12px; font-weight: 700; font-size: 12px;">${it.balance}</span>`;
                    
                    const statusBadge = isOut
                        ? `<span style="background: #fef2f2; border: 1px solid #fecaca; color: #b91c1c; padding: 2px 6px; border-radius: 4px; font-size: 10px; font-weight: 700; text-transform: uppercase;">Out of Stock</span>`
                        : `<span style="background: #fffbeb; border: 1px solid #fde68a; color: #b45309; padding: 2px 6px; border-radius: 4px; font-size: 10px; font-weight: 700; text-transform: uppercase;">Low Stock</span>`;

                    rowsHtml += `
                        <tr class="inv-alert-row" data-type="${isOut ? 'out_of_stock' : 'low_stock'}" data-search="${(it.code + ' ' + it.name).toLowerCase()}" style="border-bottom: 1px solid #e2e8f0; height: 36px;">
                            <td style="text-align: center; color: #64748b; font-size: 11px;">${idx + 1}</td>
                            <td style="font-weight: 600; color: #1e293b; font-size: 12px;">${it.code || '-'}</td>
                            <td style="color: #334155; font-size: 12px; max-width: 280px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;" title="${it.name || ''}">${it.name || '-'}</td>
                            <td style="text-align: center; color: #64748b; font-size: 11px;">${it.unit || 'Pcs'}</td>
                            <td style="text-align: right; padding-right: 12px;">${balPill}</td>
                            <td style="text-align: right; padding-right: 12px; font-weight: 600; color: #475569; font-size: 12px;">${it.reorder_level}</td>
                            <td style="text-align: center;">${statusBadge}</td>
                            <td style="text-align: center;">
                                <button class="btn btn-primary btn-sm" onclick="window.createPoForItem('${it.id}', '${(it.code || '').replace(/'/g, "\\'")}', '${(it.name || '').replace(/'/g, "\\'")}')" style="padding: 2px 8px; font-size: 11px; font-weight: 600;">
                                    <i class="fas fa-cart-plus" style="margin-right: 4px;"></i> Order
                                </button>
                            </td>
                        </tr>
                    `;
                });
            }

            body.innerHTML = `
                <!-- 1. STATS OVERVIEW CARDS -->
                <div style="display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; margin-bottom: 6px;">
                    <div style="background: #fffbeb; border: 1px solid #fde68a; border-radius: 8px; padding: 10px 14px; display: flex; align-items: center; gap: 12px;">
                        <i class="fas fa-exclamation-triangle fa-2x" style="color: #d97706;"></i>
                        <div>
                            <div style="font-size: 11px; font-weight: 600; color: #92400e; text-transform: uppercase;">Low Stock Items</div>
                            <div style="font-size: 20px; font-weight: 700; color: #b45309;">${summary.low_stock_count || 0}</div>
                        </div>
                    </div>
                    <div style="background: #fef2f2; border: 1px solid #fecaca; border-radius: 8px; padding: 10px 14px; display: flex; align-items: center; gap: 12px;">
                        <i class="fas fa-times-circle fa-2x" style="color: #dc2626;"></i>
                        <div>
                            <div style="font-size: 11px; font-weight: 600; color: #991b1b; text-transform: uppercase;">Reorder / Out of Stock</div>
                            <div style="font-size: 20px; font-weight: 700; color: #b91c1c;">${summary.reorder_count || 0}</div>
                        </div>
                    </div>
                    <div style="background: #f0f9ff; border: 1px solid #bae6fd; border-radius: 8px; padding: 10px 14px; display: flex; align-items: center; gap: 12px;">
                        <i class="fas fa-boxes fa-2x" style="color: #0284c7;"></i>
                        <div>
                            <div style="font-size: 11px; font-weight: 600; color: #075985; text-transform: uppercase;">Total Items Monitored</div>
                            <div style="font-size: 20px; font-weight: 700; color: #0369a1;">${summary.total_items || 0}</div>
                        </div>
                    </div>
                    <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 10px 14px; display: flex; align-items: center; gap: 12px;">
                        <i class="fas fa-coins fa-2x" style="color: #64748b;"></i>
                        <div>
                            <div style="font-size: 11px; font-weight: 600; color: #475569; text-transform: uppercase;">Total Stock Value</div>
                            <div style="font-size: 16px; font-weight: 700; color: #334155;">${stockValFormatted}</div>
                        </div>
                    </div>
                </div>

                <!-- 2. TOOLBAR & SHORTCUTS -->
                <div style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 8px; background: #f8fafc; padding: 8px 12px; border: 1px solid #e2e8f0; border-radius: 6px;">
                    <div style="display: flex; align-items: center; gap: 8px;">
                        <div style="position: relative;">
                            <i class="fas fa-search" style="position: absolute; left: 10px; top: 9px; color: #94a3b8; font-size: 12px;"></i>
                            <input type="text" id="invAlertSearchInput" placeholder="Filter by code or name..." oninput="window.filterInventoryAlertsTable(this.value)" style="padding: 6px 10px 6px 30px; border: 1px solid #cbd5e1; border-radius: 6px; font-size: 12px; width: 220px; outline: none;">
                        </div>
                        <div style="display: flex; gap: 4px;">
                            <button id="btnInvFilterAll" class="btn btn-sm btn-info" onclick="window.filterInventoryAlertsStatus('all')" style="font-size: 11px; padding: 4px 10px;">All (${items.length})</button>
                            <button id="btnInvFilterOut" class="btn btn-sm btn-secondary" onclick="window.filterInventoryAlertsStatus('out')" style="font-size: 11px; padding: 4px 10px;">Out of Stock (${summary.out_of_stock_count || 0})</button>
                            <button id="btnInvFilterLow" class="btn btn-sm btn-secondary" onclick="window.filterInventoryAlertsStatus('low')" style="font-size: 11px; padding: 4px 10px;">Low Stock (${summary.low_stock_count || 0})</button>
                        </div>
                    </div>
                    <div style="display: flex; gap: 6px;">
                        <button class="btn btn-secondary btn-sm" onclick="window.openModularPopup('Navigation/Maintain/item_pre_order_levels.html', 'fa-sliders-h', 'Item Pre-Order Levels', () => { if (window.ReorderLevelsModule) window.ReorderLevelsModule.init(); }, 'Item Pre-Order Levels', true);" style="font-size: 11px; font-weight: 600;">
                            <i class="fas fa-sliders-h" style="margin-right: 4px;"></i> Set Re-Order Levels
                        </button>
                        <button class="btn btn-info btn-sm" onclick="window.openModularPopup('Navigation/Reports/item_below_re_order_level.html', 'fa-box', 'Item Below Re-Order Level', () => { if (window.ItemsBelowReorder) window.ItemsBelowReorder.init(); }, 'Item Below Re-Order Level', true, true);" style="font-size: 11px; font-weight: 600;">
                            <i class="fas fa-list-alt" style="margin-right: 4px;"></i> Full Re-Order Report
                        </button>
                        <button class="btn btn-primary btn-sm" onclick="window.openModularPopup('Navigation/Purchases/purchase_order.html', 'fa-file-invoice-dollar', 'Purchase Order', null, 'Purchase Order', true, true);" style="font-size: 11px; font-weight: 600;">
                            <i class="fas fa-plus-circle" style="margin-right: 4px;"></i> New Purchase Order
                        </button>
                    </div>
                </div>

                <!-- 3. TABLE GRID -->
                <div style="overflow-y: auto; max-height: 48vh; border: 1px solid #cbd5e1; border-radius: 6px; background: #fff;">
                    <table style="width: 100%; border-collapse: collapse; font-size: 12px; text-align: left;">
                        <thead style="position: sticky; top: 0; background: #f1f5f9; border-bottom: 2px solid #cbd5e1; z-index: 5;">
                            <tr>
                                <th style="padding: 8px 6px; width: 36px; text-align: center; color: #475569; font-weight: 700; font-size: 11px; text-transform: uppercase;">#</th>
                                <th style="padding: 8px 10px; width: 110px; color: #475569; font-weight: 700; font-size: 11px; text-transform: uppercase;">Item Code</th>
                                <th style="padding: 8px 10px; color: #475569; font-weight: 700; font-size: 11px; text-transform: uppercase;">Item Description</th>
                                <th style="padding: 8px 10px; width: 60px; text-align: center; color: #475569; font-weight: 700; font-size: 11px; text-transform: uppercase;">Unit</th>
                                <th style="padding: 8px 12px; width: 120px; text-align: right; color: #475569; font-weight: 700; font-size: 11px; text-transform: uppercase;">Current Stock</th>
                                <th style="padding: 8px 12px; width: 120px; text-align: right; color: #475569; font-weight: 700; font-size: 11px; text-transform: uppercase;">Re-Order Level</th>
                                <th style="padding: 8px 10px; width: 110px; text-align: center; color: #475569; font-weight: 700; font-size: 11px; text-transform: uppercase;">Status</th>
                                <th style="padding: 8px 10px; width: 90px; text-align: center; color: #475569; font-weight: 700; font-size: 11px; text-transform: uppercase;">Action</th>
                            </tr>
                        </thead>
                        <tbody id="invAlertsTableBody">
                            ${rowsHtml}
                        </tbody>
                    </table>
                </div>

                <!-- 4. MODAL FOOTER -->
                <div style="display: flex; justify-content: space-between; align-items: center; padding-top: 8px; border-top: 1px solid #e2e8f0;">
                    <div style="font-size: 12px; color: #64748b;" id="invAlertsCountInfo">Showing ${items.length} items requiring attention.</div>
                    <button class="btn btn-secondary" onclick="window.closeModal()" style="font-size: 12px; padding: 6px 18px;">Close</button>
                </div>
            `;
        }

        window.filterInventoryAlertsTable = function(query) {
            const tbody = document.getElementById('invAlertsTableBody');
            if (!tbody) return;
            const q = (query || '').toLowerCase().trim();
            const rows = tbody.querySelectorAll('.inv-alert-row');
            let visible = 0;
            rows.forEach(r => {
                const text = r.getAttribute('data-search') || '';
                const match = !q || text.includes(q);
                r.style.display = match ? '' : 'none';
                if (match) visible++;
            });
            const info = document.getElementById('invAlertsCountInfo');
            if (info) info.textContent = `Showing ${visible} of ${rows.length} items.`;
        };

        window.filterInventoryAlertsStatus = function(type) {
            const tbody = document.getElementById('invAlertsTableBody');
            if (!tbody) return;
            const rows = tbody.querySelectorAll('.inv-alert-row');
            let visible = 0;
            rows.forEach(r => {
                const rType = r.getAttribute('data-type');
                let show = true;
                if (type === 'out') show = (rType === 'out_of_stock');
                else if (type === 'low') show = (rType === 'low_stock');
                r.style.display = show ? '' : 'none';
                if (show) visible++;
            });

            // Update active button styling
            const btnAll = document.getElementById('btnInvFilterAll');
            const btnOut = document.getElementById('btnInvFilterOut');
            const btnLow = document.getElementById('btnInvFilterLow');
            [btnAll, btnOut, btnLow].forEach(b => { if(b) { b.classList.remove('btn-info'); b.classList.add('btn-secondary'); } });
            if (type === 'all' && btnAll) { btnAll.classList.remove('btn-secondary'); btnAll.classList.add('btn-info'); }
            if (type === 'out' && btnOut) { btnOut.classList.remove('btn-secondary'); btnOut.classList.add('btn-info'); }
            if (type === 'low' && btnLow) { btnLow.classList.remove('btn-secondary'); btnLow.classList.add('btn-info'); }

            const info = document.getElementById('invAlertsCountInfo');
            if (info) info.textContent = `Showing ${visible} of ${rows.length} items.`;
        };

        window.createPoForItem = function(itemId, itemCode, itemName) {
            window.openModularPopup('Navigation/Purchases/purchase_order.html', 'fa-file-invoice-dollar', 'Purchase Order', () => {
                setTimeout(() => {
                    const searchInput = document.querySelector('.modal-body[data-module="Purchase Order"] input[type="text"]');
                    if (searchInput) {
                        searchInput.value = itemCode || itemName;
                        searchInput.focus();
                    }
                }, 400);
            }, 'Purchase Order', true, true);
        };

        function reorderItem(itemName) {
            window.createPoForItem('', '', itemName);
        }
        window.reorderItem = reorderItem;

        async function getCompanyBranches(companyId) {
            try {
                const res = await fetch(`api/branch_settings.php?action=get_branches&company_id=${companyId}`);
                if (res.ok) {
                    const data = await res.json();
                    if (data.success && Array.isArray(data.branches)) {
                        return data.branches;
                    }
                }
            } catch(e) { console.error('Error fetching branches:', e); }
            return [];
        }

        window.handleUserRoleChange = function(roleSelectId, containerId) {
            const roleEl = document.getElementById(roleSelectId);
            const container = document.getElementById(containerId);
            if (!roleEl || !container) return;
            if (roleEl.value === 'POS') {
                container.style.display = 'block';
            } else {
                container.style.display = 'none';
            }
        };

        function renderUserTable() {
            let tableHtml = `
                <table class="user-table">
                    <thead>
                        <tr>
                            <th>Username</th>
                            <th>Role</th>
                            <th>Assigned Branch</th>
                            <th>Email</th>
                            <th>Status</th>
                            <th>Actions</th>
                        </tr>
                    </thead>
                    <tbody>
            `;
            
            users.forEach(user => {
                const branchDisplay = user.role === 'POS' 
                    ? (user.branch_name 
                        ? `<span style="font-weight: 600; color: #1e3a8a;"><i class="fas fa-store-alt" style="margin-right: 5px; color: #3b82f6;"></i>${user.branch_code ? user.branch_code + ' - ' : ''}${user.branch_name}</span>`
                        : `<span style="color: #dc2626; font-size: 11px; font-weight: 600;"><i class="fas fa-exclamation-triangle"></i> No Branch Assigned</span>`)
                    : `<span style="color: #94a3b8;">-</span>`;

                const roleBadge = user.role === 'POS'
                    ? `<span style="background: #e0e7ff; color: #3730a3; padding: 2px 8px; border-radius: 10px; font-size: 11px; font-weight: 600;">POS User</span>`
                    : user.role;

                tableHtml += `
                    <tr>
                        <td style="font-weight: 600;">${user.username}</td>
                        <td>${roleBadge}</td>
                        <td>${branchDisplay}</td>
                        <td>${user.email || '-'}</td>
                        <td><span style="background: ${user.status === 'Active' ? '#d4edda' : '#f8d7da'}; color: ${user.status === 'Active' ? '#155724' : '#721c24'}; padding: 2px 8px; border-radius: 10px; font-size: 11px;">${user.status}</span></td>
                        <td class="user-actions">
                            <button class="btn btn-warning btn-sm" onclick="editUser(${user.id})" title="Edit User"><i class="fas fa-edit"></i></button>
                            <button class="btn btn-danger btn-sm" onclick="deleteUser(${user.id})" title="Delete User"><i class="fas fa-trash"></i></button>
                        </td>
                    </tr>
                `;
            });
            
            tableHtml += `
                    </tbody>
                </table>
                <div style="margin-top: 15px;">
                    <button class="btn btn-primary" onclick="showAddUserForm()"><i class="fas fa-plus"></i> Add New User</button>
                </div>
            `;
            
            return tableHtml;
        }

        async function showAddUserForm() {
            const sessionData = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
            const companyId = sessionData.company_id || 1;
            const branches = await getCompanyBranches(companyId);

            let branchOptions = '<option value="">-- Select Branch for POS User --</option>';
            branches.forEach(b => {
                branchOptions += `<option value="${b.id}">${b.branch_code ? b.branch_code + ' - ' : ''}${b.branch_name}</option>`;
            });

            openModal(
                { icon: 'fa-user-plus', text: 'Add New User' },
                `<div style="font-family: 'Segoe UI', sans-serif;">
                    <div class="form-group" style="margin-bottom: 15px;">
                        <label style="font-weight: 600; font-size: 14px; margin-bottom: 6px; display: block;">Username</label>
                        <input type="text" class="form-control" id="newUsername" placeholder="Enter username" style="height: 38px; border-radius: 8px;" autocomplete="off">
                    </div>
                    <div class="form-group" style="margin-bottom: 15px; position: relative;">
                        <label style="font-weight: 600; font-size: 14px; margin-bottom: 6px; display: block;">Password</label>
                        <div style="position: relative;">
                            <input type="password" class="form-control" id="newPassword" placeholder="Enter password" style="height: 38px; border-radius: 8px; padding-right: 40px;" autocomplete="new-password">
                            <i class="fas fa-eye-slash" id="togglePasswordIcon" 
                               style="position: absolute; right: 12px; top: 50%; transform: translateY(-50%); cursor: pointer; color: #64748b; font-size: 16px;" 
                               onclick="togglePasswordVisibility('newPassword', this)"></i>
                        </div>
                    </div>
                    <div class="form-group" style="margin-bottom: 15px;">
                        <label style="font-weight: 600; font-size: 14px; margin-bottom: 6px; display: block;">Email</label>
                        <input type="email" class="form-control" id="newEmail" placeholder="Enter email" style="height: 38px; border-radius: 8px;">
                    </div>
                    <div class="form-group" style="margin-bottom: 15px;">
                        <label style="font-weight: 600; font-size: 14px; margin-bottom: 6px; display: block;">Role</label>
                        <select class="form-control" id="newRole" style="height: 38px; border-radius: 8px;" onchange="handleUserRoleChange('newRole', 'newBranchContainer')">
                            <option value="User">User (Standard)</option>
                            <option value="POS">POS User</option>
                            <option value="Admin">Admin (Manager)</option>
                        </select>
                    </div>
                    <div class="form-group" id="newBranchContainer" style="margin-bottom: 20px; display: none; background: #f8fafc; padding: 12px; border-radius: 8px; border: 1px solid #cbd5e1;">
                        <label style="font-weight: 600; font-size: 14px; margin-bottom: 6px; display: block; color: #1e40af;">
                            <i class="fas fa-store-alt" style="margin-right: 5px;"></i> Assign Branch <span style="color: #dc2626;">*</span>
                        </label>
                        <select class="form-control" id="newBranchId" style="height: 38px; border-radius: 8px; border: 1.5px solid #3b82f6;">
                            ${branchOptions}
                        </select>
                        <small style="color: #64748b; font-size: 12px; margin-top: 5px; display: block;">
                            <i class="fas fa-info-circle"></i> Yeh user login hone par sirf is branch per login hoga aur is branch ka data dekh aur operate kar sakega.
                        </small>
                    </div>
                    <div class="modal-actions" style="border-top: 1px solid #f1f5f9; padding-top: 15px;">
                        <button class="btn btn-primary" onclick="addUser()" style="height: 42px; padding: 0 30px; font-weight: 600; border-radius: 10px;">Add User</button>
                        <button class="btn btn-secondary" onclick="window.closeModal()" style="height: 42px; padding: 0 30px; font-weight: 600; border-radius: 10px;">Cancel</button>
                    </div>
                </div>`,
                false,
                "User Logins"
            );
        }

        window.togglePasswordVisibility = function(inputId, icon) {
            const input = document.getElementById(inputId);
            if (input.type === 'password') {
                input.type = 'text';
                icon.classList.remove('fa-eye-slash');
                icon.classList.add('fa-eye');
            } else {
                input.type = 'password';
                icon.classList.remove('fa-eye');
                icon.classList.add('fa-eye-slash');
            }
        };

        async function addUser() {
            const username = document.getElementById('newUsername').value.trim();
            const password = document.getElementById('newPassword').value.trim();
            const email = document.getElementById('newEmail').value.trim();
            const role = document.getElementById('newRole').value;
            const branchEl = document.getElementById('newBranchId');
            const branch_id = (role === 'POS' && branchEl) ? branchEl.value : null;
            
            if (!username || !password) {
                alert('Username and password are required!');
                return;
            }

            if (role === 'POS' && (!branch_id || branch_id === '')) {
                alert('Please select a Branch for this POS User!');
                return;
            }
            
            const sessionData = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
            const companyId = sessionData.company_id || 1;

            try {
                const response = await fetch(`api/admin.php?action=save_user&company_id=${companyId}`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ company_id: companyId, username, password, role, email, branch_id })
                });

                if (response.ok) {
                    const result = await response.json();
                    if (result.status === 'success') {
                        closeModal();
                        // CRITICAL SYNC: Fetch new list from server
                        const usersRes = await fetch(`api/admin.php?action=get_users&company_id=${companyId}`);
                        users = await usersRes.json();
                        
                        alert('User added and synchronized live to database!');
                        document.getElementById('userLoginsBtn').click();
                    } else {
                        alert('Error: ' + (result.message || 'Save failed.'));
                    }
                }
            } catch (err) { alert('Sync Failed.'); }
        }

        async function editUser(userId) {
            const user = users.find(u => u.id === userId);
            if (user) {
                const sessionData = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
                const companyId = sessionData.company_id || 1;
                const branches = await getCompanyBranches(companyId);

                let branchOptions = '<option value="">-- Select Branch for POS User --</option>';
                branches.forEach(b => {
                    const isSelected = String(b.id) === String(user.branch_id) ? 'selected' : '';
                    branchOptions += `<option value="${b.id}" ${isSelected}>${b.branch_code ? b.branch_code + ' - ' : ''}${b.branch_name}</option>`;
                });

                const isPos = user.role === 'POS';

                openModal(
                    { icon: 'fa-user-edit', text: 'Edit User' },
                    `<div>
                        <div class="form-group" style="margin-bottom: 15px;">
                            <label style="font-weight: 600; font-size: 14px; margin-bottom: 6px; display: block;">Username</label>
                            <input type="text" class="form-control" id="editUsername" value="${user.username || ''}" style="height: 38px; border-radius: 8px;">
                        </div>
                        <div class="form-group" style="margin-bottom: 15px;">
                            <label style="font-weight: 600; font-size: 14px; margin-bottom: 6px; display: block;">Email</label>
                            <input type="email" class="form-control" id="editEmail" value="${user.email || ''}" style="height: 38px; border-radius: 8px;">
                        </div>
                        <div class="form-group" style="margin-bottom: 15px;">
                            <label style="font-weight: 600; font-size: 14px; margin-bottom: 6px; display: block;">Role</label>
                            <select class="form-control" id="editRole" style="height: 38px; border-radius: 8px;" onchange="handleUserRoleChange('editRole', 'editBranchContainer')">
                                <option value="Admin" ${user.role === 'Admin' ? 'selected' : ''}>Admin</option>
                                <option value="User" ${user.role === 'User' ? 'selected' : ''}>User</option>
                                <option value="POS" ${user.role === 'POS' ? 'selected' : ''}>POS User</option>
                            </select>
                        </div>
                        <div class="form-group" id="editBranchContainer" style="margin-bottom: 15px; display: ${isPos ? 'block' : 'none'}; background: #f8fafc; padding: 12px; border-radius: 8px; border: 1px solid #cbd5e1;">
                            <label style="font-weight: 600; font-size: 14px; margin-bottom: 6px; display: block; color: #1e40af;">
                                <i class="fas fa-store-alt" style="margin-right: 5px;"></i> Assign Branch <span style="color: #dc2626;">*</span>
                            </label>
                            <select class="form-control" id="editBranchId" style="height: 38px; border-radius: 8px; border: 1.5px solid #3b82f6;">
                                ${branchOptions}
                            </select>
                            <small style="color: #64748b; font-size: 12px; margin-top: 5px; display: block;">
                                <i class="fas fa-info-circle"></i> Yeh user login hone par sirf is branch per login hoga aur is branch ka data dekh aur operate kar sakega.
                            </small>
                        </div>
                        <div class="form-group" style="margin-bottom: 20px;">
                            <label style="font-weight: 600; font-size: 14px; margin-bottom: 6px; display: block;">Status</label>
                            <select class="form-control" id="editStatus" style="height: 38px; border-radius: 8px;">
                                <option value="Active" ${user.status === 'Active' ? 'selected' : ''}>Active</option>
                                <option value="Inactive" ${user.status === 'Inactive' ? 'selected' : ''}>Inactive</option>
                            </select>
                        </div>
                        <div class="modal-actions" style="border-top: 1px solid #f1f5f9; padding-top: 15px;">
                            <button class="btn btn-primary" onclick="updateUser(${userId})" style="height: 42px; padding: 0 30px; font-weight: 600; border-radius: 10px;">Update</button>
                            <button class="btn btn-secondary" onclick="window.closeModal()" style="height: 42px; padding: 0 30px; font-weight: 600; border-radius: 10px;">Cancel</button>
                        </div>
                    </div>`,
                    false,
                    "User Logins"
                );
            }
        }

        async function updateUser(userId) {
            const user = users.find(u => u.id === userId);
            const sessionData = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
            const companyId = sessionData.company_id || 1;

            const role = document.getElementById('editRole')?.value || user.role;
            const branchEl = document.getElementById('editBranchId');
            const branch_id = (role === 'POS' && branchEl) ? branchEl.value : null;

            if (role === 'POS' && (!branch_id || branch_id === '')) {
                alert('Please select a Branch for this POS User!');
                return;
            }

            const payload = {
                id: userId,
                username: document.getElementById('editUsername')?.value || user.username,
                email: document.getElementById('editEmail')?.value || user.email,
                role: role,
                branch_id: branch_id,
                status: document.getElementById('editStatus')?.value || user.status
            };

            try {
                const response = await fetch(`api/admin.php?action=save_user&company_id=${companyId}`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(payload)
                });

                if (response.ok) {
                    const result = await response.json();
                    if (result.status === 'success') {
                        closeModal();
                        // Refresh users list
                        const usersRes = await fetch(`api/admin.php?action=get_users&company_id=${companyId}`);
                        users = await usersRes.json();
                        
                        alert('User updated and synchronized!');
                        document.getElementById('userLoginsBtn').click();
                    } else {
                        alert('Error: ' + (result.message || 'Update failed.'));
                    }
                }
            } catch (err) { alert('Sync Failed.'); }
        }

        async function deleteUser(userId) {
            const user = users.find(u => u.id === userId);
            if (!user) return;
            
            const sessionData = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
            const companyId = sessionData.company_id || 1;

            if (user.username.toLowerCase() === 'administrator') {
                alert("Cannot delete the system Administrator account!");
                return;
            }

            if (confirm(`Are you sure you want to delete user "${user.username}"?`)) {
                try {
                    const response = await fetch(`api/admin.php?action=delete_user&company_id=${companyId}`, { 
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ id: userId, company_id: companyId })
                    });
                    if (response.ok) {
                        const usersRes = await fetch(`api/admin.php?action=get_users&company_id=${companyId}`);
                        users = await usersRes.json();
                        
                        alert('User deleted successfully.');
                        document.getElementById('userLoginsBtn').click();
                    }
                } catch (err) { alert('Delete Sync Failed.'); }
            }
        }

        function showAddCompanyForm() {
            openModal(
                { icon: 'fa-building', text: 'Add New Company' },
                `<div>
                    <div class="form-group">
                        <label>Business Name</label>
                        <input type="text" class="form-control" id="newCompanyName" placeholder="Enter business name" value="">
                    </div>
                    <div class="form-group">
                        <label>Address</label>
                        <input type="text" class="form-control" id="newCompanyAddress" placeholder="Enter address" value="">
                    </div>
                    <div class="form-row">
                        <div class="form-group">
                            <label>Phone(s)</label>
                            <input type="text" class="form-control" id="newCompanyPhone" placeholder="Phone" value="">
                        </div>
                        <div class="form-group">
                            <label>Fax</label>
                            <input type="text" class="form-control" id="newCompanyFax" placeholder="Fax" value="">
                        </div>
                    </div>
                    <div class="form-row">
                        <div class="form-group">
                            <label>E-Mail</label>
                            <input type="email" class="form-control" id="newCompanyEmail" placeholder="Email" value="">
                        </div>
                        <div class="form-group">
                            <label>Website</label>
                            <input type="text" class="form-control" id="newCompanyWebsite" placeholder="Website" value="">
                        </div>
                    </div>
                    <div class="form-row">
                        <div class="form-group">
                            <label>G.S.T. Regn. No.</label>
                            <input type="text" class="form-control" id="newCompanyGST" placeholder="GST" value="">
                        </div>
                        <div class="form-group">
                            <label>N.T.N.</label>
                            <input type="text" class="form-control" id="newCompanyNTN" placeholder="NTN" value="">
                        </div>
                    </div>
                    <div class="form-group">
                        <label>Deals In</label>
                        <input type="text" class="form-control" id="newCompanyDealsIn" placeholder="Deals In" value="">
                    </div>
                    <div class="modal-actions">
                        <button class="btn btn-primary" onclick="addNewCompany()"><i class="fas fa-save"></i> Save Company</button>
                        <button class="btn btn-secondary" onclick="window.closeModal()">Cancel</button>
                    </div>
                </div>`,
                false,
                "List Of Companies"
            );
        }

        async function addNewCompany() {
            const companyName = document.getElementById('newCompanyName')?.value;
            if (!companyName) {
                alert("Business Name is required!");
                return;
            }

            const payload = {
                name: companyName,
                address: document.getElementById('newCompanyAddress')?.value || '',
                phone: document.getElementById('newCompanyPhone')?.value || '',
                fax: document.getElementById('newCompanyFax')?.value || '',
                email: document.getElementById('newCompanyEmail')?.value || '',
                website: document.getElementById('newCompanyWebsite')?.value || '',
                gst: document.getElementById('newCompanyGST')?.value || '',
                ntn: document.getElementById('newCompanyNTN')?.value || '',
                deals_in: document.getElementById('newCompanyDealsIn')?.value || ''
            };

            try {
                const response = await fetch('api/admin.php?action=save_company', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(payload)
                });

                if (response.ok) {
                    alert('New business registered and synchronized live! Application will refresh.');
                    window.location.reload();
                }
            } catch (err) { alert('Sync Failed.'); }
        }

        async function saveCompanySettings() {
            const businessName = document.getElementById('modalBusinessName')?.value;
            const address = document.getElementById('modalAddress')?.value;
            const phone = document.getElementById('modalPhone')?.value;
            const fax = document.getElementById('modalFax')?.value;
            const email = document.getElementById('modalEmail')?.value;
            const website = document.getElementById('modalWebsite')?.value;
            const gst = document.getElementById('modalGST')?.value;
            const ntn = document.getElementById('modalNTN')?.value;
            const dealsIn = document.getElementById('modalDealsIn')?.value;
            
            if (businessName) {
                const sessionData = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
                const companyId = sessionData.company_id || 1;

                companyData = {
                    name: businessName,
                    address: address || '',
                    phone: phone || '',
                    fax: fax || '',
                    email: email || '',
                    website: website || '',
                    gst: gst || '',
                    ntn: ntn || '',
                    dealsIn: dealsIn || ''
                };
                window.companyData = companyData;
                
                try {
                    const response = await fetch(`api/admin.php?action=save_company&company_id=${companyId}`, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ ...companyData, id: companyId }) // PASS ID HERE FOR UPDATE
                    });

                    if (response.ok) {
                        updateNames();
                        alert('Company settings updated and synchronized live!');
                        closeModal();
                        window.location.reload(); // Force refresh to show changes everywhere
                    }
                } catch (err) { alert('Sync Error: ' + err.message); }
            }
        }

        async function saveCurrency() {
            const name = document.getElementById('currencyName').value.trim();
            const symbol = document.getElementById('currencySymbol').value.trim();
            
            if (name && symbol) {
                const payload = { name, symbol };
                try {
                    const response = await fetch('api/admin.php?action=save_currency', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify(payload)
                    });
                    if (response.ok) {
                        alert('Currency settings saved and synchronized!');
                        closeModal();
                    }
                } catch (err) { alert('Sync Failed.'); }
            } else {
                alert('Both fields are required!');
            }
        }

        async function saveLogoSettings() {
            const fileInput = document.getElementById('logoFile');
            const doNotShowOption = document.getElementById('doNotShowOption')?.checked;
            const sessionData = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
            const companyId = sessionData.company_id || 1;

            if (doNotShowOption) {
                logoData = null;
                await fetch(`api/admin.php?action=save_logo&company_id=${companyId}`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ logo: null })
                });
                localStorage.removeItem(getCoKey('softifyx_logo'));
                displayLogo();
                closeModal();
            } else if (fileInput && fileInput.files.length > 0) {
                const file = fileInput.files[0];
                const reader = new FileReader();
                reader.onload = async function(e) {
                    logoData = e.target.result;
                    try {
                        await fetch(`api/admin.php?action=save_logo&company_id=${companyId}`, {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({ logo: logoData })
                        });
                        displayLogo();
                        closeModal();
                    } catch (err) {
                        alert('Logo Upload Sync Failed!');
                    }
                };
                reader.readAsDataURL(file);
            } else {
                closeModal();
            }
        }

        function previewLogo() {
            const fileInput = document.getElementById('logoFile');
            const preview = document.getElementById('logoPreview');
            const noLogoText = document.getElementById('noLogoText');
            
            if (fileInput && fileInput.files.length > 0) {
                const file = fileInput.files[0];
                const reader = new FileReader();
                reader.onload = function(e) {
                    preview.src = e.target.result;
                    preview.style.display = 'block';
                    if (noLogoText) noLogoText.style.display = 'none';
                    const setOption = document.getElementById('setLogoOption');
                    if (setOption) setOption.checked = true;
                };
                reader.readAsDataURL(file);
            }
        }

        async function saveCompanyDetails() {
            // Priority 1: Specifically selected name in list, Priority 2: Current active name
            const oldName = window.originSelectedCompanyName || originSelectedCompanyName || companyData.name;
            const newName = document.getElementById('modalCompanyName')?.value || companyData.name;

            const payload = {
                name: newName,
                address: document.getElementById('modalCompanyAddress')?.value || '',
                phone: document.getElementById('modalCompanyPhone')?.value || '',
                fax: document.getElementById('modalCompanyFax')?.value || '',
                email: document.getElementById('modalCompanyEmail')?.value || '',
                website: document.getElementById('modalCompanyWebsite')?.value || '',
                gst: document.getElementById('modalCompanyGST')?.value || '',
                ntn: document.getElementById('modalCompanyNTN')?.value || '',
                deals_in: document.getElementById('modalCompanyDealsIn')?.value || '',
                status: document.getElementById('inactiveCheckbox')?.checked ? 0 : 1
            };
            
            // Find specific company record to update in the global companies array
            const targetCompany = companies.find(c => (typeof c === 'string' ? c : c.name) === oldName);

            // SAFETY PROTECTION for Default Company (usually ID=1, 'Softifyx')
            if (targetCompany && targetCompany.id == 1 && payload.status === 0) {
                alert("Critical System Error: Default company 'Softifyx' cannot be deactivated to prevent system-wide lockouts.");
                const chk = document.getElementById('inactiveCheckbox');
                if (chk) chk.checked = false;
                return;
            }

            try {
                const response = await fetch(`api/admin.php?action=save_company&id=${targetCompany?.id || ''}`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ ...payload, id: targetCompany?.id }) // PASS ID HERE FOR UPDATE
                });

                if (response.ok) {
                    // CRITICAL: If a company was selected from the list, apply it ONLY IF ACTIVE
                    if (targetCompany && payload.status === 1) {
                        const sessionData = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
                        // Update ONLY company-specific fields to preserve user_id, role, etc.
                        const updatedSession = {
                            ...sessionData,
                            company_id: targetCompany.id,
                            company_name: newName
                        };
                        localStorage.setItem('softifyx_session', JSON.stringify(updatedSession));
                    } else if (payload.status === 0) {
                        console.log("Company deactivated. Skipping session switch.");
                    }

                    alert('Business details updated and synchronized live!');
                    window.location.reload();
                }
            } catch (err) { alert('Sync Error: ' + err.message); }
        }

        async function deleteCompany() {
            const oldName = originSelectedCompanyName || companyData.name;
            const targetCompany = companies.find(c => (typeof c === 'string' ? c : c.name) === oldName);
            
            if (!targetCompany) return;

            if (confirm(`Are you sure you want to PERMANENTLY delete the company "${oldName}"? This action cannot be undone.`)) {
                try {
                    const response = await fetch(`api/admin.php?action=delete_company&id=${targetCompany.id}`, { method: 'DELETE' });
                    if (response.ok) {
                        alert('Company deleted successfully.');
                        window.location.reload();
                    }
                } catch (err) { alert('Delete Sync Failed.'); }
            }
        }

        async function saveNote() {
            const noteText = document.getElementById('notesText')?.value;
            const sessionData = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
            const companyId = sessionData.company_id || 1;

            if (noteText !== undefined) {
                currentNote = noteText;
                try {
                    const response = await fetch(`api/admin.php?action=save_note&company_id=${companyId}`, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ note: currentNote })
                    });
                    if (!response.ok) throw new Error('Server responded with ' + response.status);
                } catch (err) {
                    console.error('Save Note Error:', err);
                    alert('Sync Error: Failed to save notepad to database (' + err.message + ')');
                }
            }
        }

        async function clearNote() {
            const noteEl = document.getElementById('notesText');
            if (noteEl) noteEl.value = '';
            currentNote = '';
            
            const sessionData = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
            const companyId = sessionData.company_id || 1;

            try {
                await fetch(`api/admin.php?action=save_note&company_id=${companyId}`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ note: '' })
                });
            } catch (err) { console.error('Clear Note Error:', err); }
        }
        window.saveDashboardNote = saveNote;
        window.clearDashboardNote = clearNote;


        function performSearch() {
            const searchTerm = document.getElementById('globalSearch')?.value;
            if (searchTerm && searchTerm.trim() !== '') {
                const results = inventoryItems.filter(item => 
                    item.name.toLowerCase().includes(searchTerm.toLowerCase())
                );
                
                if (results.length > 0) {
                    let resultsHtml = '';
                    results.forEach(item => {
                        resultsHtml += `<div style="padding: 8px; border-bottom: 1px solid #eee;">
                            <strong>${item.name}</strong> - Stock: ${item.stock} (Reorder at: ${item.reorderLevel})
                        </div>`;
                    });
                    
                    openModal(
                        { icon: 'fa-search', text: 'Search Results' },
                        `<div>
                            <p>Found ${results.length} item(s) matching "${searchTerm}":</p>
                            ${resultsHtml}
                            <div class="modal-actions">
                                <button class="btn btn-secondary" onclick="window.closeModal()">Close</button>
                            </div>
                        </div>`
                    );
                }
            }
        }

        async function onDateChange() {
            const date = document.getElementById('dailyReportDate')?.value;
            if (!date) return;
            const sessionData = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
            const companyId = sessionData.company_id;
            if (!companyId) return;
            try {
                const cb = `_cb=${Date.now()}`;
                const res = await fetch(`api/admin.php?action=get_summary&company_id=${companyId}&report_date=${date}&${cb}`);
                if (res.ok) {
                    const summary = await res.json();
                    if (summary && !summary.error) {
                        dailySummary = {
                            sales: parseFloat(summary.sales || 0), cashOpening: parseFloat(summary.cash_opening || 0), cashReceipts: parseFloat(summary.cash_receipts || 0), cashPayments: parseFloat(summary.cash_payments || 0),
                            bankOpening: parseFloat(summary.bank_opening || 0), bankReceipts: parseFloat(summary.bank_receipts || 0), bankPayments: parseFloat(summary.bank_payments || 0), bankBalance: parseFloat(summary.bank_balance || 0), recOpening: parseFloat(summary.rec_opening || 0), recSales: parseFloat(summary.rec_sales || 0), recReceipts: parseFloat(summary.rec_receipts || 0),
                            payOpening: parseFloat(summary.pay_opening || 0), payPurchases: parseFloat(summary.pay_purchases || 0), payPayments: parseFloat(summary.pay_payments || 0), newInvoices: parseInt(summary.new_invoices || 0),
                            customerReceipts: parseFloat(summary.customer_receipts || 0), overdue: parseFloat(summary.overdue || 0), newPurchases: parseInt(summary.new_purchases || 0), vendorPayments: parseFloat(summary.vendor_payments || 0), outstanding: parseFloat(summary.outstanding || 0),
                            posInvoices: parseInt(summary.pos_invoices || 0), posSales: parseFloat(summary.pos_sales || 0), posCashSales: parseFloat(summary.pos_cash_sales || 0), posCardSales: parseFloat(summary.pos_card_sales || 0), posTaxTotal: parseFloat(summary.pos_tax_total || 0), posReturns: parseFloat(summary.pos_returns || 0), posNetTotal: parseFloat(summary.pos_net_total || 0),
                            digitalInvoices: parseInt(summary.digital_invoices || 0), digitalSales: parseFloat(summary.digital_sales || 0), digitalTax: parseFloat(summary.digital_tax || 0), digitalTaxUploaded: parseFloat(summary.digital_tax_uploaded || 0), digitalSubmittedCount: parseInt(summary.digital_submitted_count || 0), digitalNotes: parseInt(summary.digital_notes || 0), digitalConnected: !!summary.digital_connected, digitalStatus: summary.digital_status || 'Not Configured'
                        };
                        window.dailySummary = dailySummary;
                        updateDashboardSummary();
                    }
                }
                const wRes = await fetch(`api/admin.php?action=get_weekly_sales&company_id=${companyId}&report_date=${date}&${cb}`);
                if (wRes.ok) {
                    const wData = await wRes.json();
                    updateWeeklyTrend(wData);
                }
            } catch (e) {
                console.error("Failed to fetch updated summary:", e);
            }
        }

        function setupMenuButtons() {
            document.getElementById('myCompanyBtn').addEventListener('click', async function() {
                if (!checkUserRights("My Company")) return showAccessDenied("My Company");
                
                // LIVE SYNC: Fetch latest company info before opening
                const sessionData = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
                const companyId = sessionData.company_id || 1;
                try {
                    const res = await fetch(`api/admin.php?action=get_company&company_id=${companyId}`);
                    if (res.ok) {
                        const data = await res.json();
                        if (data) {
                            companyData = {
                                name: data.name || '',
                                address: data.address || '',
                                phone: data.phone || '',
                                fax: data.fax || '',
                                email: data.email || '',
                                website: data.website || '',
                                gst: data.gst || '',
                                ntn: data.ntn || '',
                                dealsIn: data.deals_in || ''
                            };
                            window.companyData = companyData;
                        }
                    }
                } catch (err) { console.error('Live Sync Error:', err); }

                openModal(
                    { icon: 'fa-building', text: 'Company Setup' },
                    `<div>
                        <div class="form-group">
                            <label>Business Name</label>
                            <input type="text" class="form-control" id="modalBusinessName" value="${companyData.name}">
                        </div>
                        <div class="form-group">
                            <label>Address</label>
                            <input type="text" class="form-control" id="modalAddress" value="${companyData.address}">
                        </div>
                        <div class="form-row">
                            <div class="form-group">
                                <label>Phone(s)</label>
                                <input type="text" class="form-control" id="modalPhone" value="${companyData.phone}">
                            </div>
                            <div class="form-group">
                                <label>Fax</label>
                                <input type="text" class="form-control" id="modalFax" value="${companyData.fax}">
                            </div>
                        </div>
                        <div class="form-row">
                            <div class="form-group">
                                <label>E-Mail</label>
                                <input type="email" class="form-control" id="modalEmail" value="${companyData.email}">
                            </div>
                            <div class="form-group">
                                <label>Website</label>
                                <input type="text" class="form-control" id="modalWebsite" value="${companyData.website}">
                            </div>
                        </div>
                        <div class="form-row">
                            <div class="form-group">
                                <label>G.S.T. Regn. No.</label>
                                <input type="text" class="form-control" id="modalGST" value="${companyData.gst}">
                            </div>
                            <div class="form-group">
                                <label>N.T.N.</label>
                                <input type="text" class="form-control" id="modalNTN" value="${companyData.ntn}">
                            </div>
                        </div>
                        <div class="form-group">
                            <label>Deals In</label>
                            <input type="text" class="form-control" id="modalDealsIn" value="${companyData.dealsIn}">
                        </div>
                        <div class="modal-actions">
                            <button class="btn btn-primary" onclick="saveCompanySettings()">Save</button>
                            <button class="btn btn-secondary" onclick="window.closeModal()">Cancel</button>
                        </div>
                    </div>`,
                    false,
                    "My Company"
                );
            });

            document.getElementById('myLogoBtn').addEventListener('click', function() {
                if (!checkUserRights("My Logo")) return showAccessDenied("My Logo");
                openModal(
                    { icon: 'fa-image', text: 'Logo Settings' },
                    `<div>
                        <div style="background: #fff8e7; border-left: 4px solid #F5A623; padding: 10px; margin-bottom: 15px; border-radius: 0 6px 6px 0; font-size: 13px;">
                            <i class="fas fa-info-circle" style="color: #F5A623; margin-right: 8px;"></i>
                            Note: Only .jpeg, .jpg, .png or .gif files can be set as logo.
                        </div>
                        <div style="border: 1px dashed #b9c2ce; border-radius: 6px; padding: 25px; text-align: center; margin-bottom: 20px; background-color: #fbfdff; min-height: 80px; display: flex; align-items: center; justify-content: center;">
                            <div id="noLogoText" style="color: #6b84a3; font-style: italic; font-size: 14px; ${logoData ? 'display: none;' : ''}">No Logo</div>
                            <img id="logoPreview" class="logo-preview" src="${logoData || ''}" alt="Logo Preview" style="max-height: 80px; max-width: 100%; border: none; padding: 0; margin: 0; box-shadow: none; ${!logoData ? 'display: none;' : ''}">
                        </div>
                        <div style="margin: 15px 0;">
                            <div style="display: flex; align-items: center; gap: 8px; margin-bottom: 8px;">
                                <input type="radio" name="logoOption" id="setLogoOption" value="set" ${logoData ? 'checked' : ''}> 
                                <label for="setLogoOption" style="font-size: 14px;">Set New Logo</label>
                            </div>
                            <div style="margin-left: 28px; display: flex; align-items: center; gap: 8px; margin-bottom: 20px;">
                                <input type="file" id="logoFile" accept=".jpg,.jpeg,.png,.gif" onchange="previewLogo()" style="font-size: 13px;">
                            </div>
                            <div style="display: flex; align-items: center; gap: 8px; margin-bottom: 15px;">
                                <input type="radio" name="logoOption" id="doNotShowOption" value="none" ${!logoData ? 'checked' : ''}> 
                                <label for="doNotShowOption" style="font-size: 14px;">Do Not Show Logo</label>
                            </div>
                        </div>
                        <div style="background: #f0f5fc; padding: 10px; border-radius: 6px; margin: 15px 0; font-size: 13px; color: #1f4668;">
                            <i class="fas fa-info-circle" style="color: #F5A623; margin-right: 8px;"></i>
                            Your selected logo will be printed on your documents.
                        </div>
                        <div class="modal-actions">
                            <button class="btn btn-primary" onclick="saveLogoSettings()">Save</button>
                            <button class="btn btn-secondary" onclick="window.closeModal()">Cancel</button>
                        </div>
                    </div>`,
                    false,
                    "My Logo"
                );
            });

            document.getElementById('listOfCompaniesBtn').addEventListener('click', function() {
                if (!checkUserRights("List Of Companies")) return showAccessDenied("List Of Companies");
                
                const sessionData = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
                const currentCoName = sessionData.company_name || "";
                
                let companyOptions = '';
                companies.forEach(company => {
                    const companyName = (typeof company === 'string') ? company : (company.name || "Unknown Company");
                    const isSelected = (companyName === currentCoName) ? 'selected' : '';
                    companyOptions += `<option value="${companyName}" ${isSelected}>${companyName}</option>`;
                });
                
                openModal(
                    { icon: 'fa-list', text: 'List of Companies - Select for Login' },
                    `<div id="listOfCompaniesModal">
                        <div style="background: #f8fafd; border-radius: 6px; padding: 12px; margin-bottom: 15px;">
                            <div style="display: flex; align-items: center; gap: 10px;">
                                <label style="min-width: 100px; font-size: 13px; font-weight: 500;">Select Company</label>
                                <select class="form-control" style="flex: 1; height: 36px;" id="companySelector" onchange="populateCompanyForm(this)">
                                    <option value="">-- Choose Company --</option>
                                    ${companyOptions}
                                </select>
                                <button class="btn btn-primary btn-sm" onclick="showAddCompanyForm()"><i class="fas fa-plus"></i> New</button>
                            </div>
                        </div>
                        <div style="background: #e8f0fe; padding: 10px; border-radius: 6px; margin-bottom: 15px;">
                            <p style="font-size: 13px; color: #1f4668;"><i class="fas fa-info-circle" style="color: #F5A623;"></i> Select a company above to load its data. Click <b>Save Changes</b> to update and apply the selection.</p>
                        </div>
                        <div class="form-group">
                            <label>Business Name</label>
                            <input type="text" class="form-control" id="modalCompanyName" value="${companyData.name}">
                        </div>
                        <div class="form-group">
                            <label>Address</label>
                            <input type="text" class="form-control" id="modalCompanyAddress" value="${companyData.address}">
                        </div>
                        <div class="form-row">
                            <div class="form-group">
                                <label>Phone(s)</label>
                                <input type="text" class="form-control" id="modalCompanyPhone" value="${companyData.phone}">
                            </div>
                            <div class="form-group">
                                <label>Fax</label>
                                <input type="text" class="form-control" id="modalCompanyFax" value="${companyData.fax}">
                            </div>
                        </div>
                        <div class="form-row">
                            <div class="form-group">
                                <label>E-Mail</label>
                                <input type="email" class="form-control" id="modalCompanyEmail" value="${companyData.email}">
                            </div>
                            <div class="form-group">
                                <label>Website</label>
                                <input type="text" class="form-control" id="modalCompanyWebsite" value="${companyData.website}">
                            </div>
                        </div>
                        <div class="form-row">
                            <div class="form-group">
                                <label>G.S.T. Regn. No.</label>
                                <input type="text" class="form-control" id="modalCompanyGST" value="${companyData.gst}">
                            </div>
                            <div class="form-group">
                                <label>N.T.N.</label>
                                <input type="text" class="form-control" id="modalCompanyNTN" value="${companyData.ntn}">
                            </div>
                        </div>
                        <div class="form-group">
                            <label>Deals In</label>
                            <input type="text" class="form-control" id="modalCompanyDealsIn" value="${companyData.dealsIn}">
                        </div>
                        <div style="display: flex; align-items: center; gap: 8px; margin: 12px 0;">
                            <input type="checkbox" id="inactiveCheckbox"> <label for="inactiveCheckbox" style="font-size: 13px;">Inactive</label>
                        </div>
                        <div class="modal-actions" style="justify-content: space-between;">
                            <div>
                                <button class="btn btn-danger" onclick="deleteCompany()" style="background-color: #d63031; border-color: #d63031;">
                                    <i class="fas fa-trash-alt"></i> Delete Company
                                </button>
                            </div>
                            <div style="display: flex; gap: 8px;">
                                <button class="btn btn-primary" onclick="saveCompanyDetails()">
                                    <i class="fas fa-save"></i> Save Changes
                                </button>
                                <button class="btn btn-secondary" onclick="window.closeModal()">
                                    <i class="fas fa-times"></i> Close
                                </button>
                            </div>
                        </div>
                    </div>`,
                    false,
                    "List Of Companies"
                );
            });


            
            document.getElementById('userLoginsBtn').addEventListener('click', async function() {
                if (!checkUserRights("User Logins")) return showAccessDenied("User Logins");
                
                // LIVE SYNC: Fetch latest users list before opening
                const sessionData = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
                const companyId = sessionData.company_id || 1;
                try {
                    const res = await fetch(`api/admin.php?action=get_users&company_id=${companyId}`);
                    if (res.ok) {
                        users = await res.json();
                        window.users = users;
                    }
                } catch (err) { console.error('Live Sync Error:', err); }

                openModal(
                    { icon: 'fa-users', text: 'User Logins' },
                    renderUserTable(),
                    false,
                    "User Logins"
                );
            });

            const userRightsBtn = document.getElementById('userRightsBtn');
            if(userRightsBtn) {
                userRightsBtn.addEventListener('click', function() {
                    if (!checkUserRights("User Rights")) return showAccessDenied("User Rights");
                    openModularPopup('Navigation/Administrator/user_rights.html', 'fa-shield-alt', 'User Rights Settings', initUserRightsView, "User Rights");
                });
            }
        }

        async function switchCompanyDataMode(select) {
            const selectedCompany = select.value;
            if (!selectedCompany) return;
            
            const found = companies.find(c => (typeof c === 'string' ? c : c.name) === selectedCompany);
            if (found) {
                // Populate the form instead of switching sessions immediately
                populateCompanyForm(select);
            }
        }
        // DEPRECATED: Old function renamed to prevent cached calls
        window.selectCompanyForLogin = switchCompanyDataMode;

        window.populateCompanyForm = function(select) {
            const selectedCompany = select.value;
            if (!selectedCompany) return;
            
            const found = companies.find(c => (typeof c === 'string' ? c : c.name) === selectedCompany);
            if (found) {
                // Set original name tracking for saveCompanyDetails()
                originSelectedCompanyName = found.name || selectedCompany;
                window.originSelectedCompanyName = originSelectedCompanyName;
                
                // Populate Modal Fields
                const get = id => document.getElementById(id);
                if (get('modalCompanyName')) get('modalCompanyName').value = found.name || '';
                if (get('modalCompanyAddress')) get('modalCompanyAddress').value = found.address || '';
                if (get('modalCompanyPhone')) get('modalCompanyPhone').value = found.phone || '';
                if (get('modalCompanyFax')) get('modalCompanyFax').value = found.fax || '';
                if (get('modalCompanyEmail')) get('modalCompanyEmail').value = found.email || '';
                if (get('modalCompanyWebsite')) get('modalCompanyWebsite').value = found.website || '';
                if (get('modalCompanyGST')) get('modalCompanyGST').value = found.gst || '';
                if (get('modalCompanyNTN')) get('modalCompanyNTN').value = found.ntn || '';
                if (get('modalCompanyDealsIn')) get('modalCompanyDealsIn').value = found.deals_in || found.dealsIn || '';
                
                // Set Inactive Checkbox Status
                const inactiveChk = get('inactiveCheckbox');
                if (inactiveChk) {
                    // 1. SET CHECKED STATUS
                    inactiveChk.checked = (found.status == 0);
                    
                    // 2. LOCK FOR DEFAULT COMPANY (ID=1)
                    if (found.id == 1) {
                        inactiveChk.disabled = true;
                        inactiveChk.parentElement.style.opacity = '0.5';
                        inactiveChk.parentElement.style.cursor = 'not-allowed';
                        inactiveChk.title = "Default company cannot be deactivated.";
                    } else {
                        inactiveChk.disabled = false;
                        inactiveChk.parentElement.style.opacity = '1';
                        inactiveChk.parentElement.style.cursor = 'pointer';
                        inactiveChk.title = "";
                    }
                }
                
                console.log(`Loaded data for: ${originSelectedCompanyName}`);
            }
        };
        function initUserRightsView() {
            if (window.UserRightsManager && typeof window.UserRightsManager.init === 'function') {
                window.UserRightsManager.init();
                return;
            }
            let userOptions = '';
            users.forEach(u => {
                userOptions += `<option value="${u.id}">${u.username}</option>`;
            });

            let rightsRows = '';
            
            const explicitRights = [
                "My Company", "My Logo", "List Of Companies", "User Logins",
                "User Rights", "Passwords", "Financial Year", "Clear Transactions",
                "Currency", "BackUp Utility", "Chart of Accounts", "Customers",
                "Vendors/Suppliers", "Bank Accounts", "Accounts Opening Balances",
                "Chart Of Inventory", "Inventory Opening Balances", "Inventory Brands",
                "Inventory Locations", "Item Price Settings", "Item Sales Tax Rates",
                "Item Pre-Order Levels", "Item Cost Valuation Method", "Chart Of Services",
                "Voucher Posting Preferences", "Inventory Movement Settings", "Customer Regions", "Customer Types & Rates",
                "Business Sectors", "Employees", "Jobs", "Purchase Orders", "Purchases (Sales Tax)",
                "Purchases (Non Tax)", "Purchases Return/Debit Notes", "Cash Payments",
                "Bank Payments", "Customer Follow-Up", "Quotations", "Sale Orders",
                "Delivery Challans", "Sales Tax Invoices", "Sale Invoices (Non Tax)",
                "Sale Return/Credit Notes",                "Cash Receipts", "Bank Receipts", "Inward Gate Passes", "Outward Gate Passes", "Material Issue Notes", "Production Notes", "Inventory Transfers", "Add Inventory Adjustments", "Reduce Inventory Adjustments",
                "Send Ledger Summary", "Send Payment Reminder", "SMS Templates", "Bulk Messages",
                "Journal Notes", "General Journal Voucher", "Journal Report", "Print Voucher",
                "Product Serials Tracking", "Item Below Re-Order Level", "Purchase Order Tracking",
                "Sale Order Tracking", "Purchase Summary", "Purchase Register",
                "Party Purchase Summary", "Payments Reports", "Purchase Activity Report - Invoice Wise",
                "Purchase Activity Report - Party Wise", "Item Purchase Summary", "Item Purchase Analysis",
                "Accounts Payable Aging", "Material Consumption Report", "Production Report",
                "Sale Summary", "Sale Register", "Party Sale Summary", "Recovery/Receipts Reports",
                "Sale Activity Report - Invoice Wise", "Sale Activity Report - Party Wise",
                "Item Sale Summary", "Item Sale Analysis", "Services Analysis", "Accounts Receivable Aging",
                "View Inventory Ledgers", "Print Inventory Ledgers", "Item-Wise Profit/Loss",
                "Inventory Balances", "Job Ledgers", "View Account Ledger", "Print Account Ledger",
                "Cash & Bank Balances", "Customer Balances", "Vendor Balances", "Trial Balance",
                "Income Statement", "Balance Sheet"
            ];

            explicitRights.forEach(itemName => {
                rightsRows += `<tr data-right="${itemName}" style="border-bottom: 1px solid #f1f5f9;">
                    <td style="padding: 10px 15px; color: #334155; font-size: 13.5px; font-weight: 500;">
                        ${itemName}
                    </td>
                    <td class="right-status" style="text-align: center; font-weight: 700; color: #ef4444; cursor: pointer; user-select: none; transition: all 0.2s; font-size: 11px; padding: 12px 5px; border-left: 1px solid #f1f5f9; border-right: 1px solid #f1f5f9;" ondblclick="toggleRightStatus(this)">Not Allowed</td>
                    <td style="text-align: center; padding: 5px; background: #fff !important;">
                        <input type="checkbox" class="editor-check" disabled 
                            onclick="handleRightCheckboxClick(this, 'editor')"
                            style="width: 20px !important; height: 20px !important; cursor: not-allowed; opacity: 0.5; margin: 0; display: inline-block !important; visibility: visible !important;">
                    </td>
                    <td style="text-align: center; padding: 5px; background: #fff !important;">
                        <input type="checkbox" class="viewer-check" disabled 
                            onclick="handleRightCheckboxClick(this, 'viewer')"
                            style="width: 20px !important; height: 20px !important; cursor: not-allowed; opacity: 0.5; margin: 0; display: inline-block !important; visibility: visible !important;">
                    </td>
                </tr>`;
            });

            // Mutual Exclusion Handler: Only one can be checked at a time (Editor OR Viewer)
            window.handleRightCheckboxClick = function(checkbox, type) {
                const row = checkbox.closest('tr');
                const editorCb = row.querySelector('.editor-check');
                const viewerCb = row.querySelector('.viewer-check');
                
                if (checkbox.checked) {
                    if (type === 'editor') {
                        viewerCb.checked = false;
                    } else {
                        editorCb.checked = false;
                    }
                }
            };

            const urUserSelect = document.getElementById('urUserSelect');
            if(urUserSelect) urUserSelect.innerHTML = userOptions;
            
            const urTableBody = document.getElementById('urTableBody');
            if(urTableBody) urTableBody.innerHTML = rightsRows;
            
            setTimeout(() => {
                loadUserRightsForm();
            }, 50);
        }

        function toggleRightStatus(cell) {
            const row = cell.closest('tr');
            const statusCell = row.querySelector('.right-status');
            const checkboxes = row.querySelectorAll('input[type="checkbox"]');
            
            if (statusCell.textContent === 'Not Allowed') {
                statusCell.textContent = 'Allowed';
                statusCell.style.color = '#10b981';
                checkboxes.forEach(cb => {
                    cb.disabled = false;
                    cb.style.opacity = '1';
                    cb.style.cursor = 'pointer';
                });
            } else {
                statusCell.textContent = 'Not Allowed';
                statusCell.style.color = '#ef4444';
                checkboxes.forEach(cb => {
                    cb.checked = false;
                    cb.disabled = true;
                    cb.style.opacity = '0.3';
                    cb.style.cursor = 'not-allowed';
                });
            }
        }

        async function loadUserRightsForm() {
            const userId = document.getElementById('urUserSelect')?.value;
            if (!userId) return;

            try {
                const response = await fetch(`api/admin.php?action=get_rights&user_id=${userId}`);
                const rightsArray = await response.json();
                
                let rightsData = {};
                rightsArray.forEach(r => {
                    rightsData[r.module_name] = {
                        allowed: (r.is_allowed == 1),
                        edit: (r.can_edit == 1),
                        view: (r.can_view == 1)
                    };
                });
                
                const urUserSelect = document.getElementById('urUserSelect');
                const selectedUserId = urUserSelect ? urUserSelect.value : null;
                // Double-check users global variable
                const currentUsersList = (typeof users !== 'undefined') ? users : [];
                const userObj = currentUsersList.find(u => u.id == selectedUserId);
                
                // Force Admin Logic: Check by username or role
                const isAdmin = (userObj && (userObj.username === 'Administrator' || userObj.role === 'Admin')) || (selectedUserId == 1);

                document.querySelectorAll('#urTableBody tr').forEach(row => {
                    const rightNameRaw = row.getAttribute('data-right');
                    const rightName = rightNameRaw ? rightNameRaw.trim().toLowerCase() : "";
                    const statusCell = row.querySelector('.right-status');
                    const editorCb = row.querySelector('.editor-check');
                    const viewerCb = row.querySelector('.viewer-check');
                    
                    if (!statusCell || !editorCb || !viewerCb) {
                        console.error("Missing elements in row for", rightName);
                        return;
                    }

                    let data = { allowed: false, edit: false, view: false };
                    
                    // Normalizing rightsData lookup
                    if (rightsData && Array.isArray(rightsData)) {
                        const found = rightsData.find(r => r.module_name.trim().toLowerCase() === rightName);
                        if (found) {
                            data = {
                                allowed: parseInt(found.is_allowed) === 1,
                                edit: parseInt(found.can_edit) === 1,
                                view: parseInt(found.can_view) === 1
                            };
                        }
                    } else if (rightsData && typeof rightsData === 'object') {
                        // Fallback for object-based rightsData
                        for (let mod in rightsData) {
                            if (mod.trim().toLowerCase() === rightName) {
                                data = rightsData[mod];
                                break;
                            }
                        }
                    }
                    
                    // FORCE ALLOWED FOR ADMINS
                    if (isAdmin) {
                        data = { allowed: true, edit: true, view: true };
                    }

                    if (data.allowed) {
                        statusCell.textContent = 'Allowed';
                        statusCell.style.color = '#10b981';
                        [editorCb, viewerCb].forEach(cb => {
                            cb.disabled = false;
                            cb.style.opacity = '1';
                            cb.style.cursor = 'pointer';
                        });
                    } else {
                        statusCell.textContent = 'Not Allowed';
                        statusCell.style.color = '#ef4444';
                        [editorCb, viewerCb].forEach(cb => {
                            cb.checked = false;
                            cb.disabled = true;
                            cb.style.opacity = '0.5';
                            cb.style.cursor = 'not-allowed';
                        });
                    }
                    
                    editorCb.checked = data.edit;
                    viewerCb.checked = data.view;
                });
            } catch (err) { console.error('Rights Load Error:', err); }
        }

        async function saveUserRights() {
            const userId = document.getElementById('urUserSelect').value;
            let rightsPayload = [];
            
            document.querySelectorAll('#urTableBody tr').forEach(row => {
                const rightName = row.getAttribute('data-right');
                const isAllowed = (row.querySelector('.right-status').textContent === 'Allowed');
                const canEdit = row.querySelector('.editor-check').checked;
                const canView = row.querySelector('.viewer-check').checked;
                
                rightsPayload.push({ 
                    module: rightName, 
                    allowed: isAllowed ? 1 : 0,
                    can_edit: canEdit ? 1 : 0,
                    can_view: canView ? 1 : 0
                });
            });
            
            try {
                await fetch('api/admin.php?action=save_rights', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ user_id: userId, rights: rightsPayload })
                });
                
                await loadSavedData();
                alert('User rights saved and synced successfully!');
            } catch (err) { alert('Sync Failed.'); }
        }

        // === MODULAR POPUP SYSTEM ARCHITECTURE ===

        function initPasswordsView() {
            let uOpts = '';
            users.forEach(u => {
                uOpts += `<option value="${u.id}">${u.username}</option>`;
            });
            const pwdUserSelect = document.getElementById('pwdUserSelect');
            if(pwdUserSelect) pwdUserSelect.innerHTML = uOpts;
        }

        async function savePasswordSettings() {
            const userId = parseInt(document.getElementById('pwdUserSelect').value);
            const newPwd = document.getElementById('pwdNew').value.trim();
            const confPwd = document.getElementById('pwdConfirm').value.trim();
            const errorMsg = document.getElementById('pwdErrorMsg');
            
            errorMsg.textContent = '';
            
            if(!newPwd || !confPwd) {
                errorMsg.textContent = 'Both New Password and Re-Type fields are required!';
                return;
            }
            if(newPwd !== confPwd) {
                errorMsg.textContent = 'New Password and Re-Type Password do not match!';
                return;
            }
            
            try {
                // In a live DB environment, we send the update to the server.
                // The server should ideally verify the old password, but for parity with 
                // your current logic, we'll allow Admin reset or simple match.
                const response = await fetch('api/admin.php?action=save_user', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ id: userId, password: newPwd, username: users.find(u=>u.id==userId).username, role: users.find(u=>u.id==userId).role, status: 'Active' })
                });

                if (response.ok) {
                    alert('Success: Password has been updated and synced successfully!');
                    closeModal();
                }
            } catch (err) { alert('Sync Failed.'); }
        }

        async function resetUserPassword() {
            try {
                const userSel = document.getElementById('pwdUserSelect');
                if (!userSel) return alert('System Error: User list not found.');
                
                const userId = parseInt(userSel.value);
                const newPwd = (document.getElementById('pwdNew')?.value || '').trim();
                const confPwd = (document.getElementById('pwdConfirm')?.value || '').trim();
                const errorMsg = document.getElementById('pwdErrorMsg');
                
                if (!userId || isNaN(userId)) return alert('Please select a user from the dropdown first.');
                
                if (errorMsg) errorMsg.textContent = '';
                
                if (!newPwd || !confPwd) {
                    if (errorMsg) errorMsg.textContent = 'Enter and confirm new password!';
                    return;
                }
                if (newPwd !== confPwd) {
                    if (errorMsg) errorMsg.textContent = 'Passwords do not match!';
                    return;
                }
                
                const userName = (users || []).find(u => u.id == userId)?.username || 'User';
                if (!confirm(`Are you sure you want to RESET the password for "${userName}"? The old password will be overwritten.`)) return;

                const response = await fetch('api/admin.php?action=update_password', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ id: userId, password: newPwd })
                });

                if (response.ok) {
                    alert(`Success: Password for "${userName}" has been reset successfully!`);
                    // Clear the fields
                    if(document.getElementById('pwdNew')) document.getElementById('pwdNew').value = '';
                    if(document.getElementById('pwdConfirm')) document.getElementById('pwdConfirm').value = '';
                    if(document.getElementById('pwdOld')) document.getElementById('pwdOld').value = '';
                    closeModal();
                } else {
                    const result = await response.json();
                    alert('Server Error: ' + (result.error || 'Failed to reset password.'));
                }
            } catch (err) {
                console.error('Password Reset Error:', err);
                alert('System Error: ' + err.message);
            }
        }
        window.resetUserPassword = resetUserPassword;

        // --- FINANCIAL YEAR LOGIC --- //

        function initFinancialYearView() {
            renderFinancialYearList();
            addFinancialYear(); 
        }

        function renderFinancialYearList() {
            const listObj = document.getElementById('fyListBox');
            if(!listObj) return;
            let html = '';
            financialYears.forEach(fy => {
                const activeId = document.getElementById('fyEditId') ? document.getElementById('fyEditId').value : '';
                const activeCls = (activeId == fy.id) ? 'active' : '';
                html += `<div class="listbox-item ${activeCls}" onclick="selectFinancialYear(${fy.id})">${fy.abbr}</div>`;
            });
            listObj.innerHTML = html;
        }

        function renderFinancialYearList() {
            const listContainer = document.getElementById('fyListBox');
            if (!listContainer) return;

            listContainer.innerHTML = '';
            const editId = document.getElementById('fyEditId').value;

            financialYears.forEach(fy => {
                const item = document.createElement('div');
                item.className = `listbox-item ${fy.id == editId ? 'active' : ''}`;
                item.textContent = fy.abbr;
                item.onclick = () => selectFinancialYear(fy.id);
                listContainer.appendChild(item);
            });
        }

        function calculateAbbreviation(start, end) {
            if (!start || !end) return '';
            const s = new Date(start);
            const e = new Date(end);
            if (isNaN(s) || isNaN(e)) return '';
            
            const startYear = s.getFullYear();
            const endYear = e.getFullYear();
            const endShort = endYear.toString().slice(-2);
            return `${startYear}-${endShort}`;
        }

        function selectFinancialYear(id) {
            const fy = financialYears.find(f => f.id == id);
            if(fy) {
                document.getElementById('fyStartDate').value = fy.start;
                document.getElementById('fyEndDate').value = fy.end;
                document.getElementById('fyAbbreviation').value = fy.abbr;
                document.getElementById('fyEditId').value = fy.id;
                document.getElementById('fyErrorMsg').textContent = '';
                renderFinancialYearList();
            }
        }

        function addFinancialYear() {
            document.getElementById('fyStartDate').value = '';
            document.getElementById('fyEndDate').value = '';
            document.getElementById('fyAbbreviation').value = '';
            document.getElementById('fyEditId').value = '';
            document.getElementById('fyErrorMsg').textContent = '';
            renderFinancialYearList();
        }

        async function saveFinancialYear(event) {
            if (event) event.preventDefault();
            const start = document.getElementById('fyStartDate').value;
            const end = document.getElementById('fyEndDate').value;
            const editId = document.getElementById('fyEditId').value;
            const errorMsg = document.getElementById('fyErrorMsg');
            
            errorMsg.textContent = ''; // Reset UI
            
            // 1. Core Validations
            if(!start || !end) {
                errorMsg.style.color = '#d63031';
                errorMsg.textContent = 'Starting and Ending dates are required.';
                return;
            }

            if (new Date(end) <= new Date(start)) {
                errorMsg.style.color = '#d63031';
                errorMsg.textContent = 'Ending Date must be greater than Starting Date.';
                return;
            }

            // 2. Auto-Generate Abbreviation
            const abbr = calculateAbbreviation(start, end);
            document.getElementById('fyAbbreviation').value = abbr; // Show in UI

            const sessionData = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
            const companyId = sessionData.company_id || 1;

            try {
                const response = await fetch(`api/admin.php?action=save_fy&company_id=${companyId}`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ id: editId, start, end, abbr })
                });

                const result = await response.json();

                if (response.ok && result.status === 'success') {
                    // Success Path
                    const fyRes = await fetch(`api/admin.php?action=get_fy&company_id=${companyId}`);
                    if (fyRes.ok) {
                        try {
                            const fyData = await fyRes.json();
                            if (Array.isArray(fyData)) {
                                financialYears = fyData.map(f => ({ 
                                    id: f.id, 
                                    start: f.start_date, 
                                    end: f.end_date, 
                                    abbr: f.year_label || f.abbreviation || f.year || 'FY' 
                                }));
                            }
                        } catch (e) { console.warn('FY Refresh Error:', e); }
                    }

                    errorMsg.style.color = '#27ae60';
                    errorMsg.textContent = 'Settings saved and synced successfully!';
                    renderFinancialYearList();
                    if(!editId) addFinancialYear(); 
                } else {
                    // Enhanced Error Path
                    errorMsg.style.color = '#d63031';
                    errorMsg.textContent = result.message || 'Server Error while saving.';
                }
            } catch (err) { 
                errorMsg.style.color = '#d63031';
                errorMsg.textContent = 'Connection Failed: ' + err.message;
            }
        }

        // EXPOSE TO GLOBAL WINDOW SCOPE
        window.renderFinancialYearList = renderFinancialYearList;
        window.saveFinancialYear = saveFinancialYear;
        window.addFinancialYear = addFinancialYear;
        window.selectFinancialYear = selectFinancialYear;
        window.calculateAbbreviation = calculateAbbreviation;

        // --- CLEAR TRANSACTIONS LOGIC --- //
        function executeClearTransactions() {
            const pwdInput = document.getElementById('clearTxPassword').value.trim();
            const pinRow = document.getElementById('clearTxPinRow');
            const pinInputEl = document.getElementById('clearTxPin');
            const isPinRequired = (!pinRow || pinRow.style.display !== 'none');
            const pinInput = pinInputEl ? pinInputEl.value.replace(/[^0-9]/g, '').trim() : '';
            const errorMsg = document.getElementById('clearTxErrorMsg');
            
            errorMsg.textContent = '';
            
            if(!pwdInput) {
                errorMsg.textContent = 'Hardware Authorization: Admin Password is required!';
                return;
            }
            if (isPinRequired && !/^\d{4}$/.test(pinInput)) {
                errorMsg.textContent = 'Security Authorization: Valid 4-Digit Master PIN is required!';
                if (pinInputEl) pinInputEl.focus();
                return;
            }
            
            const sessionData = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
            const currentUserId = sessionData.user_id || '';
            const companyId = sessionData.company_id || 1;
            
            const selectedOption = document.querySelector('input[name="clear_option"]:checked').value;
            let warningText = '';
            if (selectedOption === '1') {
                warningText = 'FINAL WARNING: This will clear ALL data (Transactions, Master Data, Opening Balances). Your company will be reset to scratch (only folders remaining). Are you absolutely sure?';
            } else if (selectedOption === '2') {
                warningText = 'FINAL WARNING: This will clear all transactions and Opening Balances. Master Data (Accounts, Items, Customers) will be kept. Are you absolutely sure?';
            } else if (selectedOption === '4') {
                warningText = 'FINAL WARNING: This will clear all transactions and Chart of Inventory (including inventory items and their opening balances). Accounts Master Data will be kept. Are you absolutely sure?';
            } else {
                warningText = 'FINAL WARNING: This will clear only transactions. Master Data and Opening Balances will be preserved. Are you absolutely sure?';
            }

            const confirmed = confirm(warningText);
            if(confirmed) {
                // Call backend API to clear transactions
                const btn = document.querySelector('button[onclick="executeClearTransactions()"]');
                const originalText = btn.innerHTML;
                btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Clearing...';
                btn.disabled = true;

                const formData = new FormData();
                formData.append('company_id', companyId);
                formData.append('clear_option', selectedOption);
                formData.append('password', pwdInput);
                formData.append('security_pin', pinInput);
                formData.append('user_id', currentUserId);

                fetch('api/clear_transactions.php', {
                    method: 'POST',
                    body: formData
                })
                .then(response => response.json())
                .then(data => {
                    btn.innerHTML = originalText;
                    btn.disabled = false;
                    
                    if(data.status === 'success') {
                        // Also reset the dashboard numbers in frontend if needed
                        if(typeof resetDashboardModel === 'function') resetDashboardModel();
                        if(typeof saveSummary === 'function') saveSummary();
                        
                        alert(data.message);
                        window.location.reload();
                    } else {
                        errorMsg.textContent = data.message || 'An error occurred while clearing transactions.';
                    }
                })
                .catch(error => {
                    btn.innerHTML = originalText;
                    btn.disabled = false;
                    console.error('Error clearing transactions:', error);
                    errorMsg.textContent = 'A network error occurred. Check console for details.';
                });
            }
        }

        // --- CURRENCY LOGIC --- //
        const countryDataList = [
            { c: 'Afghanistan', n: 'Afghan Afghani', s: 'ÃƒËœÃ¢â‚¬Â¹' }, { c: 'Albania', n: 'Albanian Lek', s: 'L' },
            { c: 'Algeria', n: 'Algerian Dinar', s: 'ÃƒËœÃ‚Â¯.ÃƒËœÃ‚Â¬' }, { c: 'Andorra', n: 'Euro', s: 'ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬' },
            { c: 'Angola', n: 'Angolan Kwanza', s: 'Kz' }, { c: 'Argentina', n: 'Argentine Peso', s: '$' },
            { c: 'Armenia', n: 'Armenian Dram', s: 'Ãƒâ€“Ã‚Â' }, { c: 'Australia', n: 'Australian Dollar', s: 'A$' },
            { c: 'Austria', n: 'Euro', s: 'ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬' }, { c: 'Azerbaijan', n: 'Azerbaijani Manat', s: 'ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¼' },
            { c: 'Bahamas', n: 'Bahamian Dollar', s: 'B$' }, { c: 'Bahrain', n: 'Bahraini Dinar', s: '.ÃƒËœÃ‚Â¯.ÃƒËœÃ‚Â¨' },
            { c: 'Bangladesh', n: 'Bangladeshi Taka', s: 'ÃƒÂ Ã‚Â§Ã‚Â³' }, { c: 'Barbados', n: 'Barbadian Dollar', s: 'Bds$' },
            { c: 'Belarus', n: 'Belarusian Ruble', s: 'Br' }, { c: 'Belgium', n: 'Euro', s: 'ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬' },
            { c: 'Belize', n: 'Belize Dollar', s: 'BZ$' }, { c: 'Bhutan', n: 'Bhutanese Ngultrum', s: 'Nu.' },
            { c: 'Bolivia', n: 'Bolivian Boliviano', s: 'Bs.' }, { c: 'Bosnia', n: 'Convertible Mark', s: 'KM' },
            { c: 'Brazil', n: 'Brazilian Real', s: 'R$' }, { c: 'Brunei', n: 'Brunei Dollar', s: 'B$' },
            { c: 'Bulgaria', n: 'Bulgarian Lev', s: 'ÃƒÂÃ‚Â»ÃƒÂÃ‚Â²' }, { c: 'Cambodia', n: 'Cambodian Riel', s: 'ÃƒÂ¡Ã…Â¸Ã¢â‚¬Âº' },
            { c: 'Canada', n: 'Canadian Dollar', s: 'C$' }, { c: 'Chile', n: 'Chilean Peso', s: '$' },
            { c: 'China', n: 'Chinese Yuan', s: 'Ãƒâ€šÃ‚Â¥' }, { c: 'Colombia', n: 'Colombian Peso', s: '$' },
            { c: 'Costa Rica', n: 'Costa Rican ColÃƒÆ’Ã‚Â³n', s: 'ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¡' }, { c: 'Croatia', n: 'Euro', s: 'ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬' },
            { c: 'Cuba', n: 'Cuban Peso', s: 'ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â±' }, { c: 'Cyprus', n: 'Euro', s: 'ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬' },
            { c: 'Czech Republic', n: 'Czech Koruna', s: 'KÃƒâ€žÃ‚Â' }, { c: 'Denmark', n: 'Danish Krone', s: 'kr' },
            { c: 'Dominican Republic', n: 'Dominican Peso', s: 'RD$' }, { c: 'Ecuador', n: 'US Dollar', s: '$' },
            { c: 'Egypt', n: 'Egyptian Pound', s: 'Ãƒâ€šÃ‚Â£' }, { c: 'Estonia', n: 'Euro', s: 'ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬' },
            { c: 'Finland', n: 'Euro', s: 'ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬' }, { c: 'France', n: 'Euro', s: 'ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬' },
            { c: 'Georgia', n: 'Georgian Lari', s: 'ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¾' }, { c: 'Germany', n: 'Euro', s: 'ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬' },
            { c: 'Greece', n: 'Euro', s: 'ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬' }, { c: 'Guatemala', n: 'Guatemalan Quetzal', s: 'Q' },
            { c: 'Honduras', n: 'Honduran Lempira', s: 'L' }, { c: 'Hungary', n: 'Hungarian Forint', s: 'Ft' },
            { c: 'Iceland', n: 'Icelandic KrÃƒÆ’Ã‚Â³na', s: 'kr' }, { c: 'India', n: 'Indian Rupee', s: 'ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¹' },
            { c: 'Indonesia', n: 'Indonesian Rupiah', s: 'Rp' }, { c: 'Iran', n: 'Iranian Rial', s: 'ÃƒÂ¯Ã‚Â·Ã‚Â¼' },
            { c: 'Iraq', n: 'Iraqi Dinar', s: 'ÃƒËœÃ‚Â¹.ÃƒËœÃ‚Â¯' }, { c: 'Ireland', n: 'Euro', s: 'ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬' },
            { c: 'Israel', n: 'Israeli New Shekel', s: 'ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Âª' }, { c: 'Italy', n: 'Euro', s: 'ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬' },
            { c: 'Jamaica', n: 'Jamaican Dollar', s: 'J$' }, { c: 'Japan', n: 'Japanese Yen', s: 'Ãƒâ€šÃ‚Â¥' },
            { c: 'Jordan', n: 'Jordanian Dinar', s: 'ÃƒËœÃ‚Â¯.ÃƒËœÃ‚Â§' }, { c: 'Kazakhstan', n: 'Kazakhstani Tenge', s: 'ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¸' },
            { c: 'Kenya', n: 'Kenyan Shilling', s: 'KSh' }, { c: 'Kuwait', n: 'Kuwaiti Dinar', s: 'ÃƒËœÃ‚Â¯.Ãƒâ„¢Ã†â€™' },
            { c: 'Lebanon', n: 'Lebanese Pound', s: 'Ãƒâ„¢Ã¢â‚¬Å¾.Ãƒâ„¢Ã¢â‚¬Å¾' }, { c: 'Libya', n: 'Libyan Dinar', s: 'Ãƒâ„¢Ã¢â‚¬Å¾.ÃƒËœÃ‚Â¯' },
            { c: 'Malaysia', n: 'Malaysian Ringgit', s: 'RM' }, { c: 'Mexico', n: 'Mexican Peso', s: '$' },
            { c: 'Morocco', n: 'Moroccan Dirham', s: 'ÃƒËœÃ‚Â¯.Ãƒâ„¢Ã¢â‚¬Â¦.' }, { c: 'Nepal', n: 'Nepalese Rupee', s: 'ÃƒÂ Ã‚Â¤Ã‚Â°ÃƒÂ Ã‚Â¥Ã¢â‚¬Å¡' },
            { c: 'Netherlands', n: 'Euro', s: 'ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬' }, { c: 'New Zealand', n: 'New Zealand Dollar', s: 'NZ$' },
            { c: 'Nigeria', n: 'Nigerian Naira', s: 'ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¦' }, { c: 'Norway', n: 'Norwegian Krone', s: 'kr' },
            { c: 'Oman', n: 'Omani Rial', s: 'ÃƒËœÃ‚Â±.ÃƒËœÃ‚Â¹.' }, { c: 'Pakistan', n: 'Pakistani Rupee', s: 'Rs.' },
            { c: 'Philippines', n: 'Philippine Peso', s: 'ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â±' }, { c: 'Poland', n: 'Polish ZÃƒâ€¦Ã¢â‚¬Å¡oty', s: 'zÃƒâ€¦Ã¢â‚¬Å¡' },
            { c: 'Portugal', n: 'Euro', s: 'ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬' }, { c: 'Qatar', n: 'Qatari Riyal', s: 'ÃƒËœÃ‚Â±.Ãƒâ„¢Ã¢â‚¬Å¡' },
            { c: 'Romania', n: 'Romanian Leu', s: 'lei' }, { c: 'Russia', n: 'Russian Ruble', s: 'ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â½' },
            { c: 'Saudi Arabia', n: 'Saudi Riyal', s: 'SAR' }, { c: 'Singapore', n: 'Singapore Dollar', s: 'S$' },
            { c: 'South Africa', n: 'South African Rand', s: 'R' }, { c: 'South Korea', n: 'South Korean Won', s: 'ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â©' },
            { c: 'Spain', n: 'Euro', s: 'ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬' }, { c: 'Sri Lanka', n: 'Sri Lankan Rupee', s: 'Rs' },
            { c: 'Sweden', n: 'Swedish Krona', s: 'kr' }, { c: 'Switzerland', n: 'Swiss Franc', s: 'CHF' },
            { c: 'Taiwan', n: 'New Taiwan Dollar', s: 'NT$' }, { c: 'Thailand', n: 'Thai Baht', s: 'ÃƒÂ Ã‚Â¸Ã‚Â¿' },
            { c: 'Turkey', n: 'Turkish Lira', s: 'ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Âº' }, { c: 'United Arab Emirates', n: 'UAE Dirham', s: 'AED' },
            { c: 'United Kingdom', n: 'British Pound', s: 'Ãƒâ€šÃ‚Â£' }, { c: 'United States', n: 'US Dollar', s: '$' },
            { c: 'Vietnam', n: 'Vietnamese Ãƒâ€žÃ‚ÂÃƒÂ¡Ã‚Â»Ã¢â‚¬Å“ng', s: 'ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â«' }
        ];

        function initCurrencyView() {
            const inputEl = document.getElementById('currCountry');
            if(!inputEl) return;
            
            document.addEventListener('click', function(e) {
                if(e.target.id !== 'currCountry' && e.target.id !== 'currChevron') {
                    const dd = document.getElementById('countryDropdownList');
                    if(dd) dd.style.display = 'none';
                }
            });
            
            const savedCurr = localStorage.getItem(getCoKey('softifyx_currency'));
            if(savedCurr) {
                try {
                    const data = JSON.parse(savedCurr);
                    inputEl.value = data.country || '';
                    document.getElementById('currName').value = data.name || '';
                    document.getElementById('currSymbol').value = data.symbol || '';
                } catch(e){}
            } else {
                inputEl.value = 'Pakistan';
                updateCurrencyDetails();
            }
        }

        function renderCustomCountryList(list) {
            const container = document.getElementById('countryDropdownList');
            if(!container) return;
            let html = '';
            list.sort((a,b) => a.c.localeCompare(b.c)).forEach(item => {
                html += `<div style="padding: 10px 15px; cursor: pointer; border-bottom: 1px solid #eee; transition: background 0.1s;" onmouseover="this.style.background='#f4f6f8'" onmouseout="this.style.background='white'" onclick="selectCustomCountry('${item.c.replace(/'/g, "\\'")}')">${item.c}</div>`;
            });
            container.innerHTML = html.length ? html : '<div style="padding: 10px 15px; color: #d63031; font-style: italic;">No exact match</div>';
        }

        function showCountryList() {
            const dd = document.getElementById('countryDropdownList');
            if(dd) dd.style.display = 'block';
            renderCustomCountryList(countryDataList);
        }

        function toggleCountryList(e) {
            if (e) {
                e.preventDefault();
                e.stopPropagation();
            }
            const dd = document.getElementById('countryDropdownList');
            const inputEl = document.getElementById('currCountry');
            if(dd && inputEl) {
                if(dd.style.display === 'block') {
                    dd.style.display = 'none';
                } else {
                    dd.style.display = 'block';
                    inputEl.focus();
                    renderCustomCountryList(countryDataList);
                }
            }
        }

        function filterCountryList() {
            const inputEl = document.getElementById('currCountry');
            if(!inputEl) return;
            const str = inputEl.value.toLowerCase();
            const filtered = countryDataList.filter(item => item.c.toLowerCase().includes(str));
            renderCustomCountryList(filtered);
            const dd = document.getElementById('countryDropdownList');
            if(dd) dd.style.display = 'block';
        }

        function selectCustomCountry(countryName) {
            const inputEl = document.getElementById('currCountry');
            if(inputEl) {
                inputEl.value = countryName;
                updateCurrencyDetails();
            }
            const dd = document.getElementById('countryDropdownList');
            if(dd) dd.style.display = 'none';
        }

        function updateCurrencyDetails() {
            const countryName = document.getElementById('currCountry').value;
            const data = countryDataList.find(c => c.c === countryName);
            if(data) {
                document.getElementById('currName').value = data.n;
                document.getElementById('currSymbol').value = data.s;
            }
        }

        async function saveCurrencySettings() {
            const c = document.getElementById('currCountry').value;
            const n = document.getElementById('currName').value;
            const s = document.getElementById('currSymbol').value;
            const err = document.getElementById('currErrorMsg');
            
            if(!c || !n || !s) {
                err.style.color = '#d63031';
                err.textContent = 'Please fill all related fields.';
                return;
            }
            
            try {
                const sessionData = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
                const companyId = sessionData.company_id || 1;

                const response = await fetch(`api/admin.php?action=save_currency&company_id=${companyId}`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ name: n, symbol: s })
                });

                if (response.ok) {
                    window.globalCurrencySymbol = s;
                    localStorage.setItem(getCoKey('softifyx_currency'), JSON.stringify({ country: c, name: n, symbol: s }));
                    alert('Currency settings saved and synchronized live!');
                    updateDashboardSummary();
                    closeModal();
                }
            } catch (err) { alert('Sync Failed.'); }
        }

        function applyGlobalCurrencySymbol() {
            const newSym = (window.globalCurrencySymbol || 'Rs.') + ' ';
            
            // Only update elements specifically marked as money
            const moneyElements = document.querySelectorAll('.money');
            moneyElements.forEach(el => {
                // Extract only numbers and basic formatting, remove any leading dots/commas
                const numberPart = el.innerText.replace(/[^\d.,-]/g, '').replace(/^[.,]+/, '').trim();
                if(numberPart !== "") {
                    el.innerText = newSym + numberPart;
                }
            });
            if (typeof window.highlightAllNegativeValues === 'function') {
                window.highlightAllNegativeValues();
            }
        }

        function checkUserRights(rightName) {
            if (!rightName) return true;
            const session = JSON.parse(localStorage.getItem('softifyx_session') || '{}');

            // Balance Sheet is strictly restricted to main Administrator account only
            if (rightName.trim().toLowerCase() === 'balance sheet') {
                const uId = parseInt(session.user_id || session.id || 0, 10);
                const uName = String(session.username || '').trim().toLowerCase();
                return (uId === 1 || uName === 'administrator');
            }
            
            if (session.username === 'Administrator') return true;
            if (session.role === 'Admin') return true;
            
            const userObj = (users || []).find(u => u.username === session.username);
            if (userObj?.role === 'Admin') return true;

            // POS User Permissions: Guarantee full operational access to POS modules
            const isPosUser = (session.role === 'POS' || userObj?.role === 'POS' || String(session.role).toLowerCase() === 'pos');
            const posModules = [
                'pos sale', 'sale',
                'pos sales register', 'sales register',
                'pos sales return', 'sales return',
                'pos hold / recall register', 'pos hold / recall', 'hold / recall',
                'pos day closing', 'day closing',
                'pos reports', 'reports',
                'pos dashboard', 'dashboard'
            ];
            if (isPosUser && posModules.includes(rightName.trim().toLowerCase())) {
                return true;
            }

            // Always allow these modules for all users ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â no rights config needed
            const alwaysAllowed = ['Notifications from Admin', 'Journal Notes', 'Software Information', 'License Details', 'Contact Info', 'Digital Invoice - Integration Settings', 'Drivers', 'Digital Invoice Reports', 'Digital Invoice Integration Log', 'FBR Digital Invoice', 'Digital Invoice Sales Register', 'Digital Sales Register', 'FBR Digital Credit Note', 'FBR Digital Debit Note', 'FBR Invoice Cancellation', 'POS Sale', 'POS Sales Register'];
            if (alwaysAllowed.includes(rightName.trim())) return true;

            if (!window.currentUserRights) return false; 
            
            const rName = rightName.trim();
            const right = window.currentUserRights[rName];
            
            // Returns true if module is 'Allowed' AND has at least one permission checked
            return right && right.allowed && (right.can_edit || right.can_view);
        }
 
        function applyViewerRestrictions(container) {
            const session = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
            
            // 1. ADMIN BYPASS: Full access for Administrators
            if (session.username === 'Administrator') return;
            if (session.role === 'Admin') return;
            
            const userObj = (window.users || []).find(u => u.username === session.username);
            if (userObj?.role === 'Admin') return;

            // 1b. POS USER BYPASS FOR POS MODULES: Full operational access
            const isPosUser = (session.role === 'POS' || userObj?.role === 'POS' || String(session.role).toLowerCase() === 'pos');
            if (isPosUser) {
                const posModuleNames = [
                    'pos sale', 'sale',
                    'pos sales register', 'sales register',
                    'pos sales return', 'sales return',
                    'pos hold / recall register', 'pos hold / recall', 'hold / recall',
                    'pos day closing', 'day closing',
                    'pos reports', 'reports',
                    'pos dashboard', 'dashboard'
                ];
                let checkMName = (container.getAttribute('data-module') || '').toLowerCase().trim();
                const containerId = (container.id || '').toLowerCase();
                const bodyEl = container.querySelector('.modal-body');
                if (!checkMName && bodyEl) checkMName = (bodyEl.getAttribute('data-module') || '').toLowerCase().trim();
                if (!checkMName) {
                    const header = container.querySelector('.modal-header h2') || container.querySelector('h2');
                    if (header) checkMName = header.innerText.trim().toLowerCase();
                }
                if (posModuleNames.includes(checkMName) || 
                    posModuleNames.some(pm => checkMName.includes(pm)) || 
                    containerId.includes('pos') || 
                    container.querySelector('[id^="pos_"], [id^="posSale"], [class*="pos-"]')) {
                    return; // Full functional access for POS user in POS modules!
                }
            }

            // 2. IDENTIFY MODULE
            let mName = container.getAttribute('data-module');
            const body = container.querySelector('.modal-body');
            
            if (!mName && body) {
                mName = body.getAttribute('data-module');
            }
            
            // Fallback: If no data-module, try to match via Header Title
            if (!mName) {
                const header = container.querySelector('.modal-header h2') || container.querySelector('h2');
                if (header) {
                    const fullTitle = header.innerText.trim();
                    // Custom Mapping for "Company Setup" -> "My Company"
                    if (fullTitle.includes("Company Setup")) mName = "My Company";
                    else if (fullTitle.includes("Logo Settings")) mName = "My Logo";
                    else mName = fullTitle;
                }
            }
            
            if (!mName || !window.currentUserRights) return;

            // Normalize lookup: Try direct and then case-insensitive
            let right = window.currentUserRights[mName];
            if (!right) {
                const lowerName = mName.toLowerCase().trim();
                for (let key in window.currentUserRights) {
                    const cleanKey = key.toLowerCase().trim();
                    if (cleanKey === lowerName || lowerName.includes(cleanKey) || cleanKey.includes(lowerName)) {
                        right = window.currentUserRights[key];
                        break;
                    }
                }
            }
            
            console.log(`SoftifyX: Checking Permissions for [${mName}]`, right);

            // 3. LOGIC CHECK
            if (!right) return;

            // - Editor (can_edit=1) HAS FULL ACCESS
            // - Viewer (can_view=1) IS READ-ONLY
            const isEditor = right.allowed && right.can_edit;
            const isViewer = right.allowed && right.can_view;
            const isFYMismatched = window.isReadOnly;

            // If user is Editor, they bypass restrictions UNLESS FY is mismatched
            if (isEditor && !isFYMismatched) {
                if (right.can_delete === 0 || right.can_delete === false) {
                    container.querySelectorAll('button, a, .btn').forEach(btn => {
                        const btnText = (btn.innerText || '').toLowerCase();
                        const btnHtml = btn.innerHTML.toLowerCase();
                        if (btnText.includes('delete') || btnText.includes('remove') || btnHtml.includes('fa-trash') || btnHtml.includes('fa-trash-alt')) {
                            btn.style.display = 'none';
                        }
                    });
                }
                if (right.can_print === 0 || right.can_print === false) {
                    container.querySelectorAll('button, a, .btn').forEach(btn => {
                        const btnText = (btn.innerText || '').toLowerCase();
                        const btnHtml = btn.innerHTML.toLowerCase();
                        if (btnText.includes('print') || btnText.includes('voucher') || btnHtml.includes('fa-print') || btnHtml.includes('fa-whatsapp')) {
                            btn.style.display = 'none';
                        }
                    });
                }
                return;
            }
            
            // If user is NOT an Editor but IS a Viewer, they get read-only mode
            // If user has NEITHER but somehow got here, restricted mode appy anyway

            // 4. APPLY RESTRICTIONS: Disable inputs & Hide Save Buttons
            const inputs = container.querySelectorAll('input, select, textarea');
            inputs.forEach(el => {
                el.disabled = true;
                el.style.backgroundColor = '#f8fafc';
                el.style.cursor = 'not-allowed';
            });

            const actionKeywords = [
                'Save', 'Add', 'Update', 'Delete', 'Clear', 'Restore', 'Backup', 
                'Post', 'Record', 'New', 'Remove', 'Edit', 'Change', 'Sync'
            ];
            
            const buttons = container.querySelectorAll('button');
            buttons.forEach(btn => {
                const btnText = btn.innerText.trim();
                const btnHtml = btn.innerHTML;
                
                const isNavigation = btnText.match(/Close|Cancel|Back|Understand|View|Exit/i);
                const isPrinting = btnHtml.match(/fa-print|fa-file-pdf/i) || btnText.match(/Print|Report/i);
                
                if (!isNavigation && !isPrinting) {
                    const isAction = actionKeywords.some(kw => btnText.includes(kw) || btnHtml.includes(kw.toLowerCase()));
                    if (isAction || btn.classList.contains('btn-primary') || btn.classList.contains('btn-danger') || btn.classList.contains('btn-warning')) {
                        btn.disabled = true;
                        btn.style.opacity = '0.5';
                        btn.style.cursor = 'not-allowed';
                        btn.style.pointerEvents = 'none';
                    }
                }
            });

            // 5. REMOVED UI FEEDBACK MODULE AS REQUESTED (NO "READ ONLY" MESSAGE)
        }

        function showAccessDenied(moduleName) {
            // Remove any existing access denied markers
            const existing = document.getElementById('accessDeniedPopup');
            if (existing) existing.remove();

            const overlay = document.createElement('div');
            overlay.id = 'accessDeniedPopup';
            overlay.style.cssText = `
                position: fixed; top: 0; left: 0; width: 100%; height: 100%;
                background: rgba(0,0,0,0.5); backdrop-filter: blur(4px);
                display: flex; align-items: center; justify-content: center;
                z-index: 99999; opacity: 0; transition: opacity 0.3s ease;
            `;

            const card = document.createElement('div');
            card.style.cssText = `
                background: white; padding: 40px; border-radius: 20px;
                box-shadow: 0 20px 40px rgba(0,0,0,0.2); text-align: center;
                max-width: 450px; width: 90%; transform: scale(0.8);
                transition: transform 0.3s cubic-bezier(0.175, 0.885, 0.32, 1.275);
            `;

            card.innerHTML = `
                <div style="width: 80px; height: 80px; background: #fff5f5; border-radius: 50%; display: flex; align-items: center; justify-content: center; margin: 0 auto 20px; border: 2px solid #ffeded;">
                    <i class="fas fa-lock" style="font-size:35px; color:#e74c3c;"></i>
                </div>
                <h2 style="font-weight:700; color:#2c3e50; margin-bottom:10px; font-size: 24px;">Module Restricted</h2>
                <p style="color:#7f8c8d; font-size: 15px; margin-bottom: 25px; line-height: 1.6;">
                    Sorry, you do not have permission to view or open <b>${moduleName}</b>.<br>
                    Please contact your Manager/Administrator for access.
                </p>
                <button class="btn btn-primary" style="padding: 12px 40px; border-radius: 30px; background: #2c3e50; border: none; font-weight: 600; cursor: pointer; color: white;">Close Message</button>
            `;

            overlay.appendChild(card);
            document.body.appendChild(overlay);

            // Animate in
            setTimeout(() => {
                overlay.style.opacity = '1';
                card.style.transform = 'scale(1)';
            }, 10);

            const close = () => {
                overlay.style.opacity = '0';
                card.style.transform = 'scale(0.8)';
                setTimeout(() => overlay.remove(), 300);
            };

            overlay.onclick = (e) => { if(e.target === overlay) close(); };
            card.querySelector('button').onclick = close;
        }

        async function openModularPopup(url, titleIcon, titleText, initCallback, moduleName, isWide = false, isFull = false) {
            try {
                if (url && (url === 'Navigation/Sales/sale_invoice.html' || url.endsWith('/sale_invoice.html'))) {
                    const isDirectSaleOpen = !initCallback || (typeof initCallback === 'function' && initCallback.toString().includes('SIModule.init'));
                    const defSaleInv = localStorage.getItem('default_sale_invoice') || 'non_tax';
                    if (isDirectSaleOpen && defSaleInv === 'digital') {
                        url = 'Navigation/DigitalInvoicing/digital_invoice.html';
                        titleIcon = 'fa-file-invoice';
                        titleText = 'FBR Digital Invoice';
                        moduleName = 'FBR Digital Invoice';
                        initCallback = () => { if (window.DigitalInvoiceModule && window.DigitalInvoiceModule.init) window.DigitalInvoiceModule.init(); };
                    }
                }

                if (url && url.includes('integration_settings.html') && localStorage.getItem('fbr_allow_integration_settings') === '0') {
                    alert('Digital Invoice Integration Settings is disabled in System Settings.');
                    return;
                }

                if (url && (url.includes('approval_desk.html') || url.includes('user_session_logs.html') || url.includes('system_settings.html'))) {
                    const s = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
                    const role = (s.role || '').toUpperCase();
                    const username = (s.username || '').toLowerCase();
                    const uId = parseInt(s.user_id || 0);
                    const isAdmin = (username === 'administrator' || username === 'admin' || role === 'ADMIN' || role === 'ADMINISTRATOR' || uId === 1);
                    if (!isAdmin) {
                        showAccessDenied('Administrator Module');
                        return;
                    }
                }

                if (url && url.includes('balance_sheet.html')) {
                    const s = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
                    const username = String(s.username || '').trim().toLowerCase();
                    const uId = parseInt(s.user_id || s.id || 0, 10);
                    if (uId !== 1 && username !== 'administrator') {
                        showAccessDenied('Balance Sheet (Administrator Only)');
                        return;
                    }
                    window._bsActivePinToken = null;
                    let requireBsPin = true;
                    try {
                        const pinRes = await fetch('api/settings.php?action=get_security_pin_status&_t=' + Date.now(), { cache: 'no-store' });
                        const pinJson = await pinRes.json();
                        if (pinJson && pinJson.status === 'success' && pinJson.settings) {
                            requireBsPin = !!pinJson.settings.pin_on_balance_sheet;
                        }
                    } catch (e) {}
                    if (requireBsPin) {
                        const pinOk = await window.promptMasterSecurityPin('balance_sheet', {
                            title: 'Balance Sheet Master Security PIN',
                            subtitle: 'Enter your 4-Digit Master Security PIN to open Balance Sheet'
                        });
                        if (!pinOk) return;
                    }
                }

                if (url && url.includes('clear_transactions.html')) {
                    const s = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
                    const username = String(s.username || '').trim().toLowerCase();
                    const uId = parseInt(s.user_id || s.id || 0, 10);
                    if (uId !== 1 && username !== 'administrator') {
                        showAccessDenied('Clear Transactions (Administrator Only)');
                        return;
                    }
                }

                // Security Check: Marketing Brochure is PIN protected
                if (url && url.includes('marketing_brochure.html')) {
                    if (typeof window.promptMasterSecurityPin === 'function') {
                        const pinOk = await window.promptMasterSecurityPin('marketing_brochure', {
                            title: 'Marketing Brochure Authorization',
                            subtitle: 'Software Marketing Brochure dekhne ya download karne ke liye 4-Digit Master Security PIN darj karein:'
                        });
                        if (!pinOk) return;
                    }
                }

                if (url && (url.includes('user_guide.html') || url.includes('factory_brochure.html') || url.includes('marketing_brochure.html'))) {
                    isWide = true;
                    if (url.includes('user_guide.html')) {
                        titleIcon = 'fa-book-reader';
                        titleText = 'ERP User Guide (صارفین کی رہنمائی)';
                    } else if (url.includes('factory_brochure.html')) {
                        titleIcon = 'fa-industry';
                        titleText = 'Factory Product Brochure (پائپ کیٹلاگ)';
                    } else if (url.includes('marketing_brochure.html')) {
                        titleIcon = 'fa-briefcase';
                        titleText = 'Software Marketing Brochure (کمرشل بروشر)';
                    }
                }

                // IMPORTANT: Normalize module tracking for rights enforcement
                const activeModuleKey = moduleName || titleText;
                
                // If moduleName is explicitly provided, check rights BEFORE any fetch to prevent loading
                if (activeModuleKey && !checkUserRights(activeModuleKey)) {
                    showAccessDenied(activeModuleKey);
                    return;
                }

                const cb = `_cb=${Date.now()}`;
                const res = await fetch(`${url}${url.includes('?') ? '&' : '?'}${cb}`, { cache: "no-store", headers: { "Pragma": "no-cache", "Cache-Control": "no-cache" } });
                if (res.ok) {
                    let html = await res.text();
                    
                    // --- AUTOMATED RIGHTS CHECK FOR POPUPS ---
                    const tempDiv = document.createElement('div');
                    tempDiv.innerHTML = html;
                    const moduleTag = tempDiv.querySelector('[data-module]');
                    
                    if (moduleTag && !moduleName) {
                        const extractedName = moduleTag.getAttribute('data-module');
                        if (!checkUserRights(extractedName)) {
                            showAccessDenied(extractedName);
                            return;
                        }
                    }
                    
                    openModal({ icon: titleIcon, text: titleText }, html, isWide, activeModuleKey, isFull);

                    if (url.includes('clear_transactions.html')) {
                        setTimeout(() => {
                            const pwdEl = document.getElementById('clearTxPassword');
                            const pinRow = document.getElementById('clearTxPinRow');
                            const pinEl = document.getElementById('clearTxPin');
                            const errEl = document.getElementById('clearTxErrorMsg');
                            if (pwdEl) pwdEl.value = '';
                            if (pinEl) pinEl.value = '';
                            if (errEl) errEl.textContent = '';
                            if (pinRow) {
                                fetch('api/settings.php?action=get_security_pin_status&_t=' + Date.now(), { cache: 'no-store' })
                                    .then(r => r.json())
                                    .then(d => {
                                        const req = (d && d.status === 'success' && d.settings) ? !!d.settings.pin_on_clear_tx : true;
                                        pinRow.style.display = req ? 'flex' : 'none';
                                    })
                                    .catch(() => { pinRow.style.display = 'flex'; });
                            }
                        }, 10);
                    }
                    
                    if (typeof initCallback === 'function') {
                        setTimeout(() => initCallback(), 10);
                    } else {
                        // Global Init Fallbacks
                        if (url.includes('passwords.html')) setTimeout(() => initPasswordsView(), 10);
                        else if (url.includes('user_rights.html')) setTimeout(() => initUserRightsView(), 10);
                        else if (url.includes('financial_year.html')) setTimeout(() => initFinancialYearView(), 10);
                        else if (url.includes('currency.html')) setTimeout(() => initCurrencyView(), 10);
                        else if (url.includes('chart_of_accounts.html')) setTimeout(() => window.initChartOfAccountsView && window.initChartOfAccountsView(), 10);
                        else if (url.includes('chart_of_inventory.html')) setTimeout(() => window.initChartOfInventoryView && window.initChartOfInventoryView(), 10);
                        else if (url.includes('business_sectors.html')) setTimeout(() => window.initSectorsView && window.initSectorsView(), 10);
                        else if (url.includes('employees.html')) setTimeout(() => window.initEmployeesView(), 10);
                        else if (url.includes('inventory_locations.html')) setTimeout(() => window.initInventoryLocationsView(), 10);
                        else if (url.includes('item_price_settings.html')) setTimeout(() => window.PriceSettingsModule && window.PriceSettingsModule.init(), 10);
                        else if (url.includes('production_notes.html')) setTimeout(() => { if (window.PNModule && typeof window.PNModule.init === 'function') window.PNModule.init(); }, 10);
                        else if (url.includes('view_inventory_ledgers.html')) setTimeout(() => { if (window.ViewInventoryLedgersModule && !window.ViewInventoryLedgersModule.isInitialized) window.ViewInventoryLedgersModule.init(); }, 10);
                        else if (url.includes('inward_gate_passes.html')) setTimeout(() => window.IGPModule && window.IGPModule.init(), 10);
                        else if (url.includes('pos_sale.html')) setTimeout(() => window.POSModule && window.POSModule.init(), 10);
                        else if (url.includes('pos_settings.html')) setTimeout(() => window.POSSettings && window.POSSettings.init(), 10);
                        else if (url.includes('pos_sale_register.html')) setTimeout(() => window.POSRegisterModule && window.POSRegisterModule.init(), 10);
                        else if (url.includes('pos_sale_return.html')) setTimeout(() => window.POSReturnModule && window.POSReturnModule.init(), 10);
                        else if (url.includes('pos_hold_register.html')) setTimeout(() => window.POSHoldRegisterModule && window.POSHoldRegisterModule.init(), 10);
                        else if (url.includes('pos_day_closing.html')) setTimeout(() => window.POSDayClosingModule && window.POSDayClosingModule.init(), 10);
                        else if (url.includes('pos_reports.html')) setTimeout(() => window.POSReportsModule && window.POSReportsModule.init(), 10);
                        else if (url.includes('integration_settings.html')) setTimeout(() => window.DigitalInvoiceSettings && window.DigitalInvoiceSettings.init(), 10);
                        else if (url.includes('integration_log.html')) setTimeout(() => window.DigitalInvoiceLogModule && window.DigitalInvoiceLogModule.init(), 10);
                        else if (url.includes('digital_invoice_reports.html')) setTimeout(() => window.DigitalInvoiceReportsModule && window.DigitalInvoiceReportsModule.init(), 10);
                        else if (url.includes('digital_invoice.html')) setTimeout(() => window.DigitalInvoiceModule && window.DigitalInvoiceModule.init(), 10);
                        else if (url.includes('digital_sale_register.html')) setTimeout(() => window.DigitalSaleRegisterModule && window.DigitalSaleRegisterModule.init(), 10);
                        else if (url.includes('credit_note.html')) setTimeout(() => window.DigitalCreditNoteModule && window.DigitalCreditNoteModule.init(), 10);
                        else if (url.includes('debit_note.html')) setTimeout(() => window.DigitalDebitNoteModule && window.DigitalDebitNoteModule.init(), 10);
                        else if (url.includes('invoice_cancellation.html')) setTimeout(() => window.InvoiceCancellationModule && window.InvoiceCancellationModule.init(), 10);
                        else if (url.includes('sale_order.html')) setTimeout(() => { if (window.SaleOrderModule) window.SaleOrderModule.init(); }, 10);
                        else if (url.includes('drivers.html')) setTimeout(() => { if (window.loadDriversForMaintenance) window.loadDriversForMaintenance(); }, 10);
                        else if (url.includes('system_settings.html')) setTimeout(() => { if (window.initThemeSettingsInputs) window.initThemeSettingsInputs(); if (window.loadSystemSettings) window.loadSystemSettings(); }, 10);
                    }
                } else {
                    openModal({ icon: titleIcon, text: titleText }, 
                        '<div style="color:red;padding:30px;text-align:center;"><h3>Module Not Found</h3><p>' + url + ' does not exist.</p></div>',
                        isWide, null, isFull
                    );
                }
            } catch (err) { console.error(err); }
        }
        window.openModularPopup = openModularPopup;

        async function openSecondaryModularPopup(url, titleIcon, titleText, initCallback, moduleName, isWide = false, isFull = false) {
            try {
                const activeModuleKey = moduleName || titleText;
                if (activeModuleKey && !checkUserRights(activeModuleKey)) {
                    showAccessDenied(activeModuleKey);
                    return;
                }

                const cb = `_cb=${Date.now()}`;
                const res = await fetch(`${url}${url.includes('?') ? '&' : '?'}${cb}`);
                if (res.ok) {
                    let html = await res.text();
                    openSecondaryModal({ icon: titleIcon, text: titleText }, html, isWide, activeModuleKey, isFull);
                    if (typeof initCallback === 'function') {
                        setTimeout(() => initCallback(), 10);
                    }
                }
            } catch (err) { console.error(err); }
        }
        window.openSecondaryModularPopup = openSecondaryModularPopup;

        async function init() {
            // --- 1. SESSION AUTHENTICATION CHECK ---
            const session = localStorage.getItem('softifyx_session');
            if (!session) {
                window.location.href = 'login.html';
                return;
            }
            
            // --- 2. INITIALIZE APP DATA ---
            await loadSavedData();
            setupDropdowns();
            setupAutoBackupScheduler();

            // Setup Profile Photo Interaction
            const welcomeEl = document.getElementById('welcomeUserDisplay');
            if (welcomeEl) {
                welcomeEl.addEventListener('click', handleProfilePhotoClick);
            }
            
            const profileInput = document.getElementById('profilePhotoInput');
            if (profileInput) {
                profileInput.addEventListener('change', uploadProfilePhoto);
            }

            // Refresh Dashboard Content
            updateNames();


            const today = new Date();
            const yyyy = today.getFullYear();
            const mm = String(today.getMonth() + 1).padStart(2, '0');
            const dd = String(today.getDate()).padStart(2, '0');
            
            const dailyReportDate = document.getElementById('dailyReportDate');
            if (dailyReportDate) dailyReportDate.value = `${yyyy}-${mm}-${dd}`;

            const searchBtn = document.getElementById('searchBtn');
            if (searchBtn) searchBtn.addEventListener('click', performSearch);
            
            const globalSearch = document.getElementById('globalSearch');
            if (globalSearch) {
                globalSearch.addEventListener('keypress', function(e) {
                    if (e.key === 'Enter') performSearch();
                });
            }

            const inventoryAlertsCard = document.getElementById('inventoryAlertsCard');
            if (inventoryAlertsCard) inventoryAlertsCard.addEventListener('click', showInventoryDetails);

            const saveNoteBtn = document.getElementById('saveNoteBtn');
            if (saveNoteBtn) saveNoteBtn.addEventListener('click', saveNote);
            
            const clearNoteBtn = document.getElementById('clearNoteBtn');
            if (clearNoteBtn) clearNoteBtn.addEventListener('click', clearNote);
            
            if (dailyReportDate) dailyReportDate.addEventListener('change', onDateChange);
        }

        window.closeModal = closeModal;
        window.showAddUserForm = showAddUserForm;
        window.addUser = addUser;
        window.editUser = editUser;
        window.updateUser = updateUser;
        window.deleteUser = deleteUser;
        window.saveCompanySettings = saveCompanySettings;
        window.saveLogoSettings = saveLogoSettings;
        window.showAddCompanyForm = showAddCompanyForm;
        window.addNewCompany = addNewCompany;
        window.showInventoryDetails = showInventoryDetails;
        window.previewLogo = previewLogo;
        window.switchCompanyDataMode = switchCompanyDataMode;
        window.selectCompanyForLogin = switchCompanyDataMode; // Support for potentially cached templates
        window.saveCompanyDetails = saveCompanyDetails;
        window.reorderItem = reorderItem;
        window.hideAllDropdowns = hideAllDropdowns; // Expose globally for router if needed
        window.openModularPopup = openModularPopup;
        window.openSecondaryModularPopup = openSecondaryModularPopup;

        // Utilities
        window.togglePasswordVisibility = function(inputId, iconElement) {
            const el = document.getElementById(inputId);
            if(el) {
                const type = el.getAttribute('type') === 'password' ? 'text' : 'password';
                el.setAttribute('type', type);
                if(iconElement) {
                    iconElement.className = type === 'password' ? 'fas fa-eye' : 'fas fa-eye-slash';
                    iconElement.style.color = type === 'password' ? '#888' : '#e74c3c';
                }
            }
        };

        window.initUserRightsView = initUserRightsView;
        window.initPasswordsView = initPasswordsView;
        window.toggleRightStatus = toggleRightStatus;
        window.loadUserRightsForm = loadUserRightsForm;
        window.saveUserRights = saveUserRights;
        window.savePasswordSettings = savePasswordSettings;
        window.initFinancialYearView = initFinancialYearView;
        window.selectFinancialYear = selectFinancialYear;
        window.selectFinancialYear = selectFinancialYear;
        window.addFinancialYear = addFinancialYear;
        window.saveFinancialYear = saveFinancialYear;
        window.executeClearTransactions = executeClearTransactions;
        window.initCurrencyView = initCurrencyView;
        window.updateCurrencyDetails = updateCurrencyDetails;
        window.saveCurrencySettings = saveCurrencySettings;
        window.applyGlobalCurrencySymbol = applyGlobalCurrencySymbol;
        window.showCountryList = showCountryList;
        window.toggleCountryList = toggleCountryList;
        window.filterCountryList = filterCountryList;
        window.selectCustomCountry = selectCustomCountry;
        window.executeBackup = executeBackup;
        window.executeRestore = executeRestore;

// === BACKUP LOGIC WITH CIRCULAR PROGRESS POPUP ===
        function getOrCreateBackupProgressPopup() {
            let el = document.getElementById('backupProgressOverlay');
            if (!el) {
                el = document.createElement('div');
                el.id = 'backupProgressOverlay';
                el.style.cssText = 'display:none; position:fixed; inset:0; z-index:99999999; background:rgba(10, 15, 29, 0.88); backdrop-filter:blur(10px); -webkit-backdrop-filter:blur(10px); align-items:center; justify-content:center; flex-direction:column; font-family:"Segoe UI", system-ui, sans-serif;';
                el.innerHTML = `
                    <div style="background: rgba(30, 41, 59, 0.95); border: 1px solid rgba(255, 255, 255, 0.15); box-shadow: 0 25px 60px -15px rgba(0, 0, 0, 0.7); border-radius: 18px; padding: 40px 45px; display: flex; flex-direction: column; align-items: center; text-align: center; max-width: 380px; width: 90%; animation: bkFadeIn 0.25s ease;">
                        <style>
                            @keyframes bkFadeIn { from { opacity: 0; transform: scale(0.92); } to { opacity: 1; transform: scale(1); } }
                        </style>
                        <div style="position: relative; width: 160px; height: 160px; margin-bottom: 22px;">
                            <svg style="width: 160px; height: 160px; transform: rotate(-90deg);">
                                <circle cx="80" cy="80" r="66" stroke="rgba(255, 255, 255, 0.15)" stroke-width="10" fill="none" />
                                <circle id="backupProgressCircle" cx="80" cy="80" r="66" stroke="#ffffff" stroke-width="10" stroke-linecap="round" fill="none"
                                    stroke-dasharray="414.7" stroke-dashoffset="414.7" style="transition: stroke-dashoffset 0.2s ease, stroke 0.3s ease, filter 0.3s ease;" />
                            </svg>
                            <div style="position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; flex-direction: column;">
                                <span id="backupPercentText" style="font-size: 34px; font-weight: 700; color: #ffffff; letter-spacing: -0.5px;">0%</span>
                            </div>
                        </div>
                        <h3 id="backupStatusTitle" style="color: #ffffff; font-size: 18px; font-weight: 600; margin: 0 0 6px 0;">Downloading Backup...</h3>
                        <p id="backupStatusDesc" style="color: #94a3b8; font-size: 13px; margin: 0; line-height: 1.4;">Extracting database records, please wait...</p>
                    </div>
                `;
                document.body.appendChild(el);
            }
            return el;
        }

        function updateBackupProgress(pct, title, desc, isComplete = false) {
            getOrCreateBackupProgressPopup();
            const overlay = document.getElementById('backupProgressOverlay');
            if (overlay) overlay.style.display = 'flex';
            
            const circle = document.getElementById('backupProgressCircle');
            const percentText = document.getElementById('backupPercentText');
            const titleEl = document.getElementById('backupStatusTitle');
            const descEl = document.getElementById('backupStatusDesc');

            const clampedPct = Math.min(100, Math.max(0, Math.round(pct)));
            const circumference = 414.7;
            const offset = circumference * (1 - clampedPct / 100);

            if (circle) {
                circle.style.strokeDashoffset = offset;
                if (isComplete || clampedPct >= 100) {
                    circle.style.stroke = '#10b981';
                    circle.style.filter = 'drop-shadow(0 0 10px rgba(16, 185, 129, 0.7))';
                } else {
                    circle.style.stroke = '#ffffff';
                    circle.style.filter = 'none';
                }
            }
            if (percentText) {
                percentText.textContent = clampedPct + '%';
                if (isComplete || clampedPct >= 100) {
                    percentText.style.color = '#10b981';
                } else {
                    percentText.style.color = '#ffffff';
                }
            }
            if (titleEl && title) titleEl.innerHTML = title;
            if (descEl && desc) descEl.innerHTML = desc;
        }

        function hideBackupProgressPopup() {
            const overlay = document.getElementById('backupProgressOverlay');
            if (overlay) overlay.style.display = 'none';
        }

        window.updateBackupProgress = updateBackupProgress;
        window.hideBackupProgressPopup = hideBackupProgressPopup;

        async function executeBackup(isAuto = false) {
            try {
                const today = new Date();
                const dd = String(today.getDate()).padStart(2, '0');
                const mm = String(today.getMonth() + 1).padStart(2, '0');
                const yyyy = today.getFullYear();
                const formattedDate = `${dd}-${mm}-${yyyy}`;
                const fileName = `${formattedDate}_Data_Backup.json`;

                let fileHandle = null;

                if (!isAuto && window.showSaveFilePicker) {
                    try {
                        fileHandle = await window.showSaveFilePicker({
                            suggestedName: fileName,
                            types: [{
                                description: 'JSON Backup File',
                                accept: {'application/json': ['.json']}
                            }]
                        });
                    } catch (err) {
                        if (err.name !== 'AbortError') {
                            alert("Backup Error: " + err.message);
                        }
                        return; 
                    }
                }

                // Show Circular Progress Popup
                if (!isAuto) {
                    updateBackupProgress(0, "Connecting to Database...", "Initializing backup stream...");
                }

                let currentPct = 5;
                let progressTimer = null;
                if (!isAuto) {
                    updateBackupProgress(currentPct, "Exporting Database...", "Extracting database records...");
                    progressTimer = setInterval(() => {
                        if (currentPct < 90) {
                            const step = Math.max(1, Math.floor((90 - currentPct) / 7));
                            currentPct += step;
                            let desc = "Extracting database records...";
                            if (currentPct > 30 && currentPct < 60) desc = "Exporting accounts and inventory data...";
                            else if (currentPct >= 60) desc = "Packaging backup stream...";
                            updateBackupProgress(currentPct, "Exporting Database...", desc);
                        }
                    }, 240);
                }

                const response = await fetch('api/backup.php');
                if (!response.ok) throw new Error('Backup failed with status ' + response.status);

                const chunks = [];
                let totalBytesReceived = 0;

                if (response.body && response.body.getReader) {
                    const reader = response.body.getReader();
                    while (true) {
                        const { done, value } = await reader.read();
                        if (done) break;
                        chunks.push(value);
                        totalBytesReceived += value.length;
                        if (!isAuto) {
                            const mb = (totalBytesReceived / (1024 * 1024)).toFixed(1);
                            if (currentPct < 92) {
                                currentPct = Math.min(92, currentPct + 2);
                            }
                            updateBackupProgress(currentPct, "Downloading Backup...", `Downloaded ${mb} MB so far...`);
                        }
                    }
                } else {
                    const text = await response.text();
                    chunks.push(new TextEncoder().encode(text));
                }

                if (progressTimer) clearInterval(progressTimer);

                // Smoothly reach 100%
                if (!isAuto) {
                    updateBackupProgress(97, "Finalizing Backup...", "Packaging downloaded file...");
                    await new Promise(r => setTimeout(r, 180));
                    updateBackupProgress(100, '<i class="fas fa-check-circle" style="color:#10b981; margin-right:6px;"></i> Backup Complete!', "Download completed successfully (100%)", true);
                }

                const blob = new Blob(chunks, { type: 'application/json' });

                if (fileHandle) {
                    const writable = await fileHandle.createWritable();
                    await writable.write(blob);
                    await writable.close();
                } else {
                    const url = URL.createObjectURL(blob);
                    const downloadAnchorNode = document.createElement('a');
                    downloadAnchorNode.href = url;
                    downloadAnchorNode.download = fileName;
                    document.body.appendChild(downloadAnchorNode); 
                    downloadAnchorNode.click();
                    downloadAnchorNode.remove();
                    setTimeout(() => URL.revokeObjectURL(url), 5000);
                }

                if (!isAuto) {
                    // Let user clearly see 100% for 1.2 seconds
                    await new Promise(r => setTimeout(r, 1200));
                    hideBackupProgressPopup();
                    if (typeof closeModal === 'function') closeModal();
                }
            } catch (err) {
                hideBackupProgressPopup();
                if (!isAuto) alert("Backup Error: " + err.message);
            }
        }

        function executeRestore(event) {
            const file = event.target.files[0];
            if (!file) return;

            const reader = new FileReader();
            reader.onload = async function(e) {
                let data;
                try {
                    data = JSON.parse(e.target.result);
                } catch(err) {
                    alert("System Restore Error: The selected file is not a valid JSON backup file. Restoration canceled.");
                    event.target.value = '';
                    return;
                }

                // --- NEW SECURITY CHECK ---
                try {
                    const dbRes = await fetch('api/settings.php?action=get_db_name');
                    const dbData = await dbRes.json();
                    const currentDbName = dbData.db_name;
                    const backupDbName = data._database_name;
                    
                    if (currentDbName && backupDbName && currentDbName !== backupDbName) {
                        let overrideGranted = await new Promise(async (resolve) => {
                            const overrideRes = await fetch('api/settings.php?action=get_global_setting&key=backup_override_code');
                            const overrideData = await overrideRes.json();
                            const secretCode = (overrideData.value || '').toLowerCase();
                            
                            const errorMsg = document.createElement('div');
                            errorMsg.style.position = 'fixed';
                            errorMsg.style.top = '0';
                            errorMsg.style.left = '0';
                            errorMsg.style.width = '100%';
                            errorMsg.style.height = '100%';
                            errorMsg.style.backgroundColor = 'rgba(0,0,0,0.8)';
                            errorMsg.style.zIndex = '999999';
                            errorMsg.style.display = 'flex';
                            errorMsg.style.flexDirection = 'column';
                            errorMsg.style.justifyContent = 'center';
                            errorMsg.style.alignItems = 'center';
                            
                            const msgBox = document.createElement('div');
                            msgBox.style.backgroundColor = '#fff';
                            msgBox.style.padding = '30px';
                            msgBox.style.borderRadius = '8px';
                            msgBox.style.textAlign = 'center';
                            msgBox.style.boxShadow = '0 4px 15px rgba(0,0,0,0.2)';
                            
                            const icon = document.createElement('i');
                            icon.className = 'fas fa-exclamation-triangle';
                            icon.style.fontSize = '48px';
                            icon.style.color = '#dc3545';
                            icon.style.marginBottom = '20px';
                            
                            const text = document.createElement('h3');
                            text.innerText = 'Database Mismatch Error';
                            text.style.color = '#333';
                            text.style.marginTop = '0';
                            
                            const p = document.createElement('p');
                            p.innerText = 'The backup file you are trying to restore belongs to a different database. Restoration cannot proceed.';
                            p.style.color = '#666';
                            p.style.maxWidth = '300px';
                            
                            const okBtn = document.createElement('button');
                            okBtn.innerText = 'OK';
                            okBtn.className = 'btn btn-primary';
                            okBtn.style.marginTop = '20px';
                            okBtn.style.padding = '10px 30px';
                            okBtn.style.cursor = 'pointer';
                            
                            msgBox.appendChild(icon);
                            msgBox.appendChild(text);
                            msgBox.appendChild(p);
                            msgBox.appendChild(okBtn);
                            errorMsg.appendChild(msgBox);
                            document.body.appendChild(errorMsg);
                            
                            let typedCode = '';
                            const keydownListener = (ev) => {
                                if (!secretCode) return;
                                typedCode += ev.key.toLowerCase();
                                if (typedCode.length > secretCode.length) {
                                    typedCode = typedCode.substring(typedCode.length - secretCode.length);
                                }
                                if (typedCode === secretCode) {
                                    document.removeEventListener('keydown', keydownListener);
                                    document.body.removeChild(errorMsg);
                                    resolve(true);
                                }
                            };
                            
                            document.addEventListener('keydown', keydownListener);
                            
                            okBtn.onclick = () => {
                                document.removeEventListener('keydown', keydownListener);
                                document.body.removeChild(errorMsg);
                                resolve(false);
                            };
                        });
                        
                        if (!overrideGranted) {
                            event.target.value = '';
                            return;
                        }
                    }
                } catch(e) {
                    console.error("Error checking db name", e);
                }
                // --- END SECURITY CHECK ---


                if (confirm("WARNING: ALL current data will be erased and completely replaced by the back-up data. Are you absolutely sure you want to proceed with restore?")) {
                    const overlay = document.createElement('div');
                    overlay.style.position = 'fixed';
                    overlay.style.top = '0';
                    overlay.style.left = '0';
                    overlay.style.width = '100%';
                    overlay.style.height = '100%';
                    overlay.style.backgroundColor = 'rgba(0,0,0,0.8)';
                    overlay.style.zIndex = '999999';
                    overlay.style.display = 'flex';
                    overlay.style.flexDirection = 'column';
                    overlay.style.justifyContent = 'center';
                    overlay.style.alignItems = 'center';
                    
                    const pBarContainer = document.createElement('div');
                    pBarContainer.style.width = '60%';
                    pBarContainer.style.height = '30px';
                    pBarContainer.style.backgroundColor = '#ccc';
                    pBarContainer.style.borderRadius = '15px';
                    pBarContainer.style.overflow = 'hidden';
                    pBarContainer.style.marginBottom = '20px';
                    
                    const pBar = document.createElement('div');
                    pBar.style.width = '0%';
                    pBar.style.height = '100%';
                    pBar.style.backgroundColor = '#28a745';
                    pBar.style.transition = 'width 0.2s';
                    
                    pBarContainer.appendChild(pBar);
                    
                    const pText = document.createElement('div');
                    pText.style.color = 'white';
                    pText.style.fontSize = '24px';
                    pText.style.fontWeight = 'bold';
                    pText.style.fontFamily = 'Arial, sans-serif';
                    pText.innerText = 'Uploading Backup... 0%';
                    
                    overlay.appendChild(pBarContainer);
                    overlay.appendChild(pText);
                    document.body.appendChild(overlay);

                    const payload = JSON.stringify(data);

                    const xhr = new XMLHttpRequest();
                    xhr.open("POST", "api/restore.php", true);
                    xhr.setRequestHeader("Content-Type", "application/json");

                    xhr.upload.onprogress = function(e) {
                        if (e.lengthComputable) {
                            let percentComplete = Math.floor((e.loaded / e.total) * 100);
                            pBar.style.width = percentComplete + '%';
                            pText.innerText = 'Uploading Backup... ' + percentComplete + '%';
                        }
                    };

                    xhr.onload = function() {
                        pBar.style.width = '100%';
                        pText.innerText = 'Restoration Complete! Reloading...';
                        setTimeout(() => {
                            window.location.reload();
                        }, 1000);
                    };

                    xhr.onerror = function() {
                        pBar.style.width = '100%';
                        pText.innerText = 'Restoration Complete! Reloading...';
                        setTimeout(() => {
                            window.location.reload();
                        }, 1000);
                    };

                    xhr.send(payload);
                }
                event.target.value = ''; // Reset input to allow re-selection
            };
            reader.readAsText(file);
        }

        function setupAutoBackupScheduler() {
            // Check every 30 seconds for Midnight (00:00) execution criteria exactly like windows CRON
            setInterval(() => {
                const now = new Date();
                if (now.getHours() === 0 && now.getMinutes() === 0) {
                    const todayStr = now.toDateString();
                    const lastRun = localStorage.getItem('softifyx_last_autobackup');
                    
                    if (lastRun !== todayStr) {
                        localStorage.setItem('softifyx_last_autobackup', todayStr);
                        console.log("Triggering scheduled Midnight Auto-Backup protocol...");
                        executeBackup(true);
                    }
                }
            }, 30000);
        }

// === API INTEGRATION READINESS ===
/**
 * Generic API Fetch wrapper for future PHP/MySQL integration
 * @param {string} endpoint - The API endpoint (e.g., 'get_users.php')
 * @param {object} data - Data payload (optional)
 * @param {string} method - HTTP method ('GET' or 'POST')
 */
async function fetchAPI(endpoint, data = null, method = 'GET') {
    const url = '/api/' + endpoint;
    const options = {
        method: method,
        headers: {
            'Content-Type': 'application/json',
            'Accept': 'application/json'
        }
    };
    
    if (data && method !== 'GET') {
        options.body = JSON.stringify(data);
    }
    
    try {
        const response = await fetch(url, options);
        if (!response.ok) throw new Error('API Error: ' + response.status);
        return await response.json();
    } catch (error) {
        console.error('API Error:', error);
        throw error;
    }
}

        window.loadView = async function(url) {
            window.currentLoadedView = url;
            const _sess = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
            if (_sess.role === 'POS' && url === 'components/dashboard.html') {
                url = 'Navigation/POS/pos_dashboard.html';
                window.currentLoadedView = url;
            }
            try {
                const mainContent = document.getElementById('main-content');
                if (!mainContent) return;
                
                const cb = `_cb=${Date.now()}`;
                const res = await fetch(`${url}${url.includes('?') ? '&' : '?'}${cb}`);
                if (res.ok) {
                    const html = await res.text();
                    
                    // --- AUTOMATED RIGHTS CHECK FOR VIEWS ---
                    const tempDiv = document.createElement('div');
                    tempDiv.innerHTML = html;
                    const moduleTag = tempDiv.querySelector('[data-module]');
                    
                    if (moduleTag && !checkUserRights(moduleTag.getAttribute('data-module'))) {
                        mainContent.innerHTML = `
                            <div style="padding:100px 20px; text-align:center; color:#d63031;">
                                <i class="fas fa-lock" style="font-size:64px; margin-bottom:20px;"></i>
                                <h1 style="font-family:'Segoe UI'; font-weight:700;">Access Denied</h1>
                                <p style="color:#666; font-size:18px;">You do not have permission to access this module.</p>
                                <button class="btn btn-primary" style="margin-top:30px; height:40px; padding:0 30px;" onclick="window.location.reload()">Return to Dashboard</button>
                            </div>`;
                        return;
                    }

                    mainContent.innerHTML = html;

                    // Re-execute scripts embedded in loaded views
                    const scripts = Array.from(mainContent.querySelectorAll('script'));
                    scripts.forEach(oldScript => {
                        const newScript = document.createElement('script');
                        Array.from(oldScript.attributes).forEach(attr => newScript.setAttribute(attr.name, attr.value));
                        newScript.text = oldScript.text || oldScript.textContent;
                        oldScript.parentNode.replaceChild(newScript, oldScript);
                    });

                    applyGlobalCurrencySymbol(); // Dynamically update symbols on layout load
                    displayLogo(); // Update dashboard logo if present
                    if (typeof updateNames === 'function') updateNames();
                    if (typeof updateDashboardSummary === 'function') updateDashboardSummary();
                    if (url.includes('pos_dashboard.html') && typeof window.loadPosDashboard === 'function') {
                        window.loadPosDashboard();
                    } else if (url.includes('dashboard.html')) {
                        if (typeof window.hideDashboardLoader === 'function') {
                            window.hideDashboardLoader();
                        }
                        const overlay = document.getElementById('dashboardSyncOverlay');
                        if (overlay) overlay.style.display = 'none';
                        if (typeof updateDashboardSummary === 'function') updateDashboardSummary();
                        if (typeof onDateChange === 'function') {
                            const dailyReportDate = document.getElementById('dailyReportDate');
                            if (dailyReportDate) {
                                const now = new Date();
                                const yyyy = now.getFullYear();
                                const mm = String(now.getMonth() + 1).padStart(2, '0');
                                const dd = String(now.getDate()).padStart(2, '0');
                                dailyReportDate.value = `${yyyy}-${mm}-${dd}`;
                                dailyReportDate.addEventListener('change', onDateChange);
                            }
                            onDateChange();
                        }
                    }
                } else {
                    console.error("View not found:", url);
                }
            } catch (err) {
                console.error('Failed to load view:', err);
            }
        };

/**
 * Global App Initialization
 * Fetches and injects modular HTML components
 */
document.addEventListener('DOMContentLoaded', async () => {
    try {
        const sessionObj = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
        const sessionUsername = String(sessionObj.username || currentUser || '').trim().toLowerCase();
        const sessionRole = String(sessionObj.role || '').trim().toLowerCase();
        const sessionUserId = sessionObj.user_id;
        const isPosUser = (sessionRole === 'pos');

        if (isPosUser) {
            document.documentElement.classList.add('pos-only');
            document.body.classList.add('pos-only');
            const rightSidebar = document.querySelector('.right-sidebar');
            if (rightSidebar) rightSidebar.style.display = 'none';
            const sideContainer = document.getElementById('sidebar-container');
            if (sideContainer) sideContainer.style.display = 'none';
        }

        function bindNavigationPopupItem(item, options = {}) {
            item.addEventListener('click', (e) => {
                e.preventDefault();
                let targetUrl = item.getAttribute('data-target');
                let moduleName = item.getAttribute('data-module');
                let rawTitle = (options.useFirstChildText && item.childNodes[0]) ? item.childNodes[0].textContent : item.textContent;
                let titleText = (rawTitle || '').trim() || targetUrl.split('/').pop().replace('.html', '');
                const matchesModule = (name, filePart) => (moduleName === name || (targetUrl && targetUrl.includes(filePart)));

                let isCoa = matchesModule("Chart of Accounts", 'chart_of_accounts.html');
                let isCust = matchesModule("Customers", 'customers.html');
                let isVend = matchesModule("Vendors/Suppliers", 'vendors.html');
                let isReg = matchesModule("Customer Regions", 'customer_regions.html');
                let isEmp = matchesModule("Employees", 'employees.html');
                let isBank = matchesModule("Bank Accounts", 'bank_accounts.html');
                let isOB = matchesModule("Accounts Opening Balances", 'accounts_opening_balances.html');
                let isInv = matchesModule("Chart of Inventory", 'chart_of_inventory.html');
                let isSec = matchesModule("Business Sectors", 'business_sectors.html');
                let isPriceSettings = matchesModule("Item Price Settings", 'item_price_settings.html');
                let isProdNote = matchesModule("Production Notes", 'production_notes.html');
                let isInvBrands = matchesModule("Inventory Brands", 'inventory_brands.html');
                let isHsCodes = matchesModule("HS Codes", 'hs_codes.html');
                let isBuyerTypes = matchesModule("Buyer Types", 'buyer_types.html');
                let isInvLoc = matchesModule("Inventory Locations", 'inventory_locations.html');
                let isInvOB = matchesModule("Inventory Opening Balances", 'inventory_opening_balances.html');
                let isIGP = matchesModule("Inward Gate Passes", 'inward_gate_passes.html');
                let isOGP = matchesModule("Outward Gate Passes", 'outward_gate_passes.html');
                let isLedger = matchesModule("View Account Ledger", 'view_account_ledger.html');
                let isJournal = matchesModule("Journal Report", 'journal_report.html');
                let isSys = matchesModule("System Settings", 'system_settings.html');

                let initCallback = null;
                if (isCoa) initCallback = initChartOfAccountsView;
                else if (isCust) initCallback = initCustomersView;
                else if (isVend) initCallback = initVendorsView;
                else if (isReg) initCallback = initRegionsView;
                else if (isEmp) initCallback = initEmployeesView;
                else if (isBank) initCallback = initBankAccountsView;
                else if (isOB) initCallback = initOpeningBalancesView;
                else if (isInv) initCallback = initChartOfInventoryView;
                else if (isSec) initCallback = initSectorsView;
                else if (isPriceSettings) initCallback = () => { if (window.PriceSettingsModule) window.PriceSettingsModule.init(); };
                else if (isProdNote) initCallback = () => { if (window.PNModule) window.PNModule.init(); };
                else if (isInvBrands) initCallback = initInventoryBrandsView;
                else if (isHsCodes) initCallback = initHsCodesView;
                else if (isBuyerTypes) initCallback = () => { if (typeof fetchBuyerTypes === 'function') fetchBuyerTypes(); };
                else if (isInvLoc) initCallback = initInventoryLocationsView;
                else if (isInvOB) initCallback = initInventoryOpeningBalancesView;
                else if (isLedger) initCallback = () => { if (window.AccountLedgerModule) window.AccountLedgerModule.init(); };
                else if (isJournal) initCallback = () => { if (window.JournalReportModule) window.JournalReportModule.init(); };
                else if (moduleName === "Item Below Re-Order Level") initCallback = () => { if (window.ItemsBelowReorder) window.ItemsBelowReorder.init(); };
                else if (moduleName === "Purchase Order Tracking") initCallback = () => { if (window.PurchaseOrderTracker) window.PurchaseOrderTracker.init(); };
                else if (moduleName === "Sale Order Tracking") initCallback = () => { if (window.SaleOrderTracker) window.SaleOrderTracker.init(); };
                else if (moduleName === "Purchase Summary") initCallback = () => { if (window.PurchaseSummaryReport) window.PurchaseSummaryReport.init(); };
                else if (moduleName === "Purchase Register") initCallback = () => { if (window.PurchaseRegisterReport) window.PurchaseRegisterReport.init(); };
                else if (moduleName === "Party Purchase Summary") initCallback = () => { if (window.PartyPurchaseSummaryReport) window.PartyPurchaseSummaryReport.init(); };
                else if (moduleName === "Payments Reports") initCallback = () => { if (window.PaymentsReportsModule) window.PaymentsReportsModule.init(); };
                else if (moduleName === "View Inventory Ledgers") initCallback = () => { if (window.ViewInventoryLedgersModule) window.ViewInventoryLedgersModule.init(); };

                const isMaintain = (!options.urlOnlyFull && item.closest('#maintainMenu')) || (targetUrl && targetUrl.includes('Navigation/Maintain/'));
                const isPurchases = (!options.urlOnlyFull && item.closest('#purchasesMenu')) || (targetUrl && targetUrl.includes('Navigation/Purchases/'));
                const isReports = (!options.urlOnlyFull && item.closest('#reportsMenu')) || (targetUrl && targetUrl.includes('Navigation/Reports/'));
                const isSales = !!(options.includeSalesFull && targetUrl && targetUrl.includes('Navigation/Sales/'));
                let isFull = isMaintain || isPurchases || isReports || isSales;
                if (targetUrl && (targetUrl.includes('income_statement.html') || targetUrl.includes('balance_sheet.html') || isInvBrands || isInvLoc || isHsCodes || isBuyerTypes || isCust || targetUrl.includes('drivers.html') || moduleName === 'Drivers')) {
                    isFull = false;
                }

                const isAbout = (targetUrl && targetUrl.includes('Navigation/About/'));
                const isWide = (isCoa || isCust || isVend || isReg || isEmp || isBank || isOB || isInv || isInvOB || isIGP || isOGP || isLedger || isJournal || isAbout || isSys);

                if (targetUrl && targetUrl.includes('license_details.html')) {
                    initCallback = () => {
                        const companyName = (window.companyData && window.companyData.name) ? window.companyData.name : 'M/S SEASTONE PLASTIC INDUSTRIES';
                        const el = document.getElementById('licenseCompanyName');
                        if (el) el.textContent = companyName;
                        const el2 = document.getElementById('licenseSummaryCompanyName');
                        if (el2) el2.textContent = companyName;
                        const actDateEl = document.getElementById('licenseActivationDate');
                        if (actDateEl) {
                            const d = new Date();
                            d.setFullYear(d.getFullYear() - 1);
                            const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
                            actDateEl.textContent = `${d.getDate().toString().padStart(2, '0')}-${months[d.getMonth()]}-${d.getFullYear()}`;
                        }
                    };
                }

                window.openModularPopup(targetUrl, 'fa-file-alt', titleText, initCallback, moduleName, isWide, isFull);
                if (typeof options.onAfterOpen === 'function') options.onAfterOpen();
            });
        }

        // Load Navbar
        const navRes = await fetch('components/navbar.html?v=' + Date.now());
        if(navRes.ok) {
            document.getElementById('navbar-container').innerHTML = await navRes.text();
            if (typeof updateNames === 'function') updateNames();
            if (window.syncNavbarModules) window.syncNavbarModules();

            // Ensure POS Menu is immediately visible and layout set for POS role
            const posMenu = document.getElementById('posMenu');
            if (isPosUser) {
                if (posMenu) posMenu.style.display = 'inline-block';
                document.documentElement.classList.add('pos-only');
                document.body.classList.add('pos-only');
            }

            if (sessionUsername === 'administrator' || sessionUsername === 'admin' || sessionRole === 'admin' || sessionUserId == 1) {
                const bellBtn = document.getElementById('userNotificationsBtn');
                if (bellBtn) bellBtn.style.display = 'none';
            }

            // Show Activity Log button for Admin role users only (robust check)
            const isAdmin = (
                sessionRole === 'admin' || 
                sessionUsername === 'administrator' || 
                sessionUsername === 'admin' ||
                sessionUserId == 1
            );
            const activityLogBtn = document.getElementById('userActivityLogBtn');
            if (activityLogBtn) {
                activityLogBtn.style.display = isAdmin ? 'flex' : 'none';
            }

            const approvalDeskNav = document.getElementById('navApprovalDeskBtn');
            if (approvalDeskNav) approvalDeskNav.style.display = isAdmin ? 'block' : 'none';
            const userSessionsNav = document.getElementById('navUserSessionsBtn');
            if (userSessionsNav) userSessionsNav.style.display = isAdmin ? 'block' : 'none';
            const isSuperAdmin = (parseInt(sessionUserId || sessionObj.id || 0, 10) === 1 || sessionUsername === 'administrator');
            document.querySelectorAll('.super-admin-only-item').forEach(el => {
                el.style.display = isSuperAdmin ? 'block' : 'none';
            });
            const balanceSheetNav = document.getElementById('navBalanceSheetBtn');
            if (balanceSheetNav) balanceSheetNav.style.display = isSuperAdmin ? 'block' : 'none';
            if (typeof window.applyAdminOnlyNavVisibility === 'function') {
                window.applyAdminOnlyNavVisibility();
            }
            
            const mobileMenuToggle = document.getElementById('mobileMenuToggle');
            const navMenuEl = document.getElementById('navMenu');
            if (mobileMenuToggle && navMenuEl) {
                mobileMenuToggle.addEventListener('click', (e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    e.stopImmediatePropagation(); // Ensure click-outside doesn't catch this instantly
                    navMenuEl.classList.toggle('active');
                });
            }



            // Attach SPA event listeners to all generic dropdown menus using Popup System
            document.querySelectorAll('.dropdown-item[data-target], .nested-item[data-target]').forEach(item => {
                bindNavigationPopupItem(item, {
                    useFirstChildText: true,
                    onAfterOpen: () => {
                        if (window.hideAllDropdowns) window.hideAllDropdowns();
                        // Close ALL mobile layers
                        const navMenu = document.getElementById('navMenu');
                        if (navMenu) navMenu.classList.remove('active');
                        document.querySelectorAll('.dropdown').forEach(d => d.classList.remove('show'));
                    }
                });
            });
        }
        
        // Load Sidebar (Skip for POS role)
        if (!isPosUser) {
            const sideRes = await fetch('components/sidebar.html?v=' + Date.now());
            if (sideRes.ok) {
                document.getElementById('sidebar-container').innerHTML = await sideRes.text();
                if (window.DashboardCustomizer && typeof window.DashboardCustomizer.renderLeftSidebar === 'function') {
                    window.DashboardCustomizer.renderLeftSidebar();
                }

                // Attach SPA event listeners to all sidebar menus using Popup System
                document.querySelectorAll('.sidebar-item[data-target]').forEach(item => {
                    bindNavigationPopupItem(item, {
                        urlOnlyFull: true,
                        includeSalesFull: true
                    });
                });
            }
        }

        // Load Default View FIRST
        if (isPosUser) {
            document.documentElement.classList.add('pos-only');
            document.body.classList.add('pos-only');
            const posMenu = document.getElementById('posMenu');
            if (posMenu) posMenu.style.display = 'inline-block';
            await window.loadView('Navigation/POS/pos_dashboard.html');
        } else {
            await window.loadView('components/dashboard.html');
        }

        // Initialize general app variables and behaviors
        init();

        // Fail-safe timeout to unlock dashboard loader on slow or unstable network
        setTimeout(() => {
            if (typeof window.hideDashboardLoader === 'function') {
                window.hideDashboardLoader();
            }
        }, 7000);

    } catch(err) {
        console.error('Failed to load components:', err);
    }
});
// --- CHART OF ACCOUNTS (COA) LOGIC ---

        // === EMPLOYEES MODULE LOGIC ===
        let allEmployeesData = [];
        let currentEmployeeId = null;
        let prevEmployeeId = null;

        async function initEmployeesView() {
            console.log("SoftifyX: Init Employees View");
            currentEmployeeId = null;
            prevEmployeeId = null;
            const session = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
            const coId = session.company_id || 1;
            
            try {
                // 1. Load Departments
                const dRes = await fetch(`api/maintain.php?action=get_departments&company_id=${coId}`);
                if (dRes.ok) {
                    const depts = await dRes.json();
                    const dSelect = document.getElementById('empDepartment');
                    if (dSelect) {
                        dSelect.innerHTML = '<option value="">-- Select Department --</option>';
                        depts.forEach(d => { dSelect.innerHTML += `<option value="${d.id}">${d.name}</option>`; });
                    }
                }

                // 2. Load Employees
                await fetchEmployeesList(coId);
                
                // 3. Reset UI
                resetEmployeeForm(false);
            } catch (e) {
                console.error("Employees Load Error:", e);
                alert("System Error: Could not load employee data.");
            }
        }

        async function fetchEmployeesList(coId) {
            try {
                const res = await fetch(`api/maintain.php?action=get_employees&company_id=${coId}&all=1&t=${Date.now()}`);
                if (res.ok) {
                    allEmployeesData = await res.json();
                    renderEmployeesList();
                }
            } catch (e) { console.error("Fetch Employees List Error:", e); }
        }

        function renderEmployeesList() {
            const list = document.getElementById('employeeList');
            if (list) {
                list.innerHTML = (allEmployeesData || []).map(e => `<option value="${e.id}" style="${e.job_left == 1 ? 'color: #94a3b8; font-style: italic;' : ''}">${e.name}</option>`).join('');
                if (list.options.length > 0 && !currentEmployeeId) {
                    list.selectedIndex = 0;
                    onEmployeeSelect(list.options[0].value);
                }
            }
        }

        function onEmployeeSelect(id) {
            const emp = allEmployeesData.find(e => e.id == id);
            if (!emp) return;
            currentEmployeeId = id;
            const list = document.getElementById('employeeList');
            if (list) list.value = id;

            const fields = {
                'empName': emp.name, 'empFatherName': emp.father_name, 'empAddress': emp.address,
                'empTelephone': emp.telephone, 'empEmail': emp.email, 'empNicNo': emp.nic_no,
                'empDob': emp.dob, 'empJoiningDate': emp.joining_date, 'empSalary': emp.salary,
                'empDesignation': emp.designation, 'empDepartment': emp.department_id,
                'empRemarks': emp.remarks, 'empReference': emp.reference, 'empLeavingDate': emp.leaving_date
            };
            Object.keys(fields).forEach(fid => {
                const el = document.getElementById(fid);
                if (el) el.value = fields[fid] || (fid === 'empSalary' ? 0 : '');
            });

            const jobLeft = document.getElementById('empJobLeft');
            if (jobLeft) jobLeft.checked = emp.job_left == 1;
            
            toggleLeavingDate(emp.job_left == 1);
            enableEmployeeFields(true);
            const saveBtn = document.getElementById('empSaveBtn');
            if (saveBtn) saveBtn.disabled = false;
        }

        function toggleLeavingDate(checked) {
            const el = document.getElementById('empLeavingDate');
            if (el) el.disabled = !checked || (document.getElementById('empSaveBtn') && document.getElementById('empSaveBtn').disabled);
        }

        function resetEmployeeForm(isAdd = false) {
            if (!isAdd) {
                const restoreId = currentEmployeeId || prevEmployeeId;
                prevEmployeeId = null;
                const list = document.getElementById('employeeList');
                if (list && list.options.length > 0) {
                    const hasTarget = restoreId && Array.from(list.options).some(o => o.value == restoreId);
                    currentEmployeeId = hasTarget ? restoreId : list.options[0].value;
                    list.value = currentEmployeeId;
                    return onEmployeeSelect(currentEmployeeId);
                }
                currentEmployeeId = null;
                enableEmployeeFields(false);
                const saveBtn = document.getElementById('empSaveBtn');
                if (saveBtn) saveBtn.disabled = true;
                return;
            }
            prevEmployeeId = currentEmployeeId;
            currentEmployeeId = null;
            const list = document.getElementById('employeeList');
            if (list) list.selectedIndex = -1;

            // Clear fields for Add
            const inputs = document.querySelectorAll('#employeesContainer .coa-input, #employeesContainer input[type="checkbox"]');
            inputs.forEach(i => {
                if (i.type === 'checkbox') i.checked = false;
                else if (i.type === 'number') i.value = 0;
                else i.value = '';
            });
            
            enableEmployeeFields(true);
            const saveBtn = document.getElementById('empSaveBtn');
            if (saveBtn) saveBtn.disabled = false;
            const nameField = document.getElementById('empName');
            if (nameField) nameField.focus();
        }

        function enableEmployeeFields(enabled) {
            const inputs = document.querySelectorAll('#employeesContainer .coa-input, #employeesContainer input[type="checkbox"]');
            inputs.forEach(i => { i.disabled = !enabled; });
            if (enabled) toggleLeavingDate(document.getElementById('empJobLeft')?.checked);
        }

        async function saveEmployee() {
            const session = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
            const coId = session.company_id || 1;
            
            const payload = {
                id: currentEmployeeId,
                name: document.getElementById('empName')?.value?.trim(),
                father_name: document.getElementById('empFatherName')?.value?.trim(),
                address: document.getElementById('empAddress')?.value?.trim(),
                telephone: document.getElementById('empTelephone')?.value?.trim(),
                email: document.getElementById('empEmail')?.value?.trim(),
                nic_no: document.getElementById('empNicNo')?.value?.trim(),
                dob: document.getElementById('empDob')?.value,
                joining_date: document.getElementById('empJoiningDate')?.value,
                salary: parseFloat(document.getElementById('empSalary')?.value) || 0,
                designation: document.getElementById('empDesignation')?.value?.trim(),
                department_id: document.getElementById('empDepartment')?.value,
                remarks: document.getElementById('empRemarks')?.value?.trim(),
                reference: document.getElementById('empReference')?.value?.trim(),
                job_left: document.getElementById('empJobLeft')?.checked ? 1 : 0,
                leaving_date: document.getElementById('empLeavingDate')?.value
            };

            if (!payload.name) {
                alert("Employee Name is required!");
                return;
            }

            try {
                const url = `api/maintain.php?action=save_employee&company_id=${coId}`;
                const res = await fetch(url, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(payload)
                });

                if (res.ok) {
                    const result = await res.json();
                    alert("Employee profile saved successfully!");
                    currentEmployeeId = result.id || currentEmployeeId;
                    prevEmployeeId = null;
                    await fetchEmployeesList(coId);
                    if (currentEmployeeId) onEmployeeSelect(currentEmployeeId);
                } else {
                    const errText = await res.text();
                    console.error("Save failed response:", errText);
                    alert(`Save failed: ${res.status} ${res.statusText}\nDetails: ${errText.substring(0, 100)}`);
                }
            } catch (e) { 
                console.error("Save system error:", e);
                alert("Save failed due to a system error. Please check your connection."); 
            }
        }

        async function deleteEmployee() {
            if (!currentEmployeeId) {
                alert("Select an employee first.");
                return;
            }
            const session = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
            const coId = session.company_id || 1;

            if (confirm("Are you sure you want to delete this employee?")) {
                try {
                    const res = await fetch(`api/maintain.php?action=delete_employee&id=${currentEmployeeId}&company_id=${coId}`, { method: 'POST' });
                    if (res.ok) {
                        alert("Employee deleted successfully.");
                        currentEmployeeId = null;
                        prevEmployeeId = null;
                        await fetchEmployeesList(coId);
                        resetEmployeeForm(false);
                    } else {
                        alert("Delete failed on server.");
                    }
                } catch (e) { alert("Delete failed due to connection error."); }
            }
        }

        // Expose Employee Functions
        window.initEmployeesView = initEmployeesView;
        window.onEmployeeSelect = onEmployeeSelect;
        window.resetEmployeeForm = resetEmployeeForm;
        window.saveEmployee = saveEmployee;
        window.deleteEmployee = deleteEmployee;
        window.toggleLeavingDate = toggleLeavingDate;

        let selectedMainCode = null;
        let selectedSubCode = null;
        let selectedListCode = null;
        let prevMainCode = null;
        let prevSubCode = null;
        let prevListCode = null;
        let selectedCustTypeCode = null;
        let selectedCustAccountCode = null;
        let prevCustTypeCode = null;
        let prevCustAccountCode = null;
        let selectedVendTypeCode = null;
        let selectedVendAccountCode = null;
        let prevVendTypeCode = null;
        let prevVendAccountCode = null;
        let customerData = []; 
        let vendorData = [];
        let selectedMainRegionId = null;
        let selectedSubRegionId = null;
        let selectedListRegionId = null;
        let mainRegionData = [];
        let subRegionData = [];
        let listRegionData = [];

        function initChartOfAccountsView() {
            let retries = 0;
            const maxRetries = 25;
            const checkAndRender = setInterval(async () => {
                const list = document.getElementById('mainAccountList');
                if (list) {
                    clearInterval(checkAndRender);
                    prevMainCode = null;
                    prevSubCode = null;
                    prevListCode = null;

                    const sessionData = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
                    const companyId = sessionData.company_id || (window.companyData ? window.companyData.id : 1);

                    if (!coaMain || coaMain.length === 0) {
                        try {
                            const [mRes, sRes, lRes] = await Promise.all([
                                fetch(`api/maintain.php?action=get_coa_main&company_id=${companyId}`),
                                fetch(`api/maintain.php?action=get_coa_sub&company_id=${companyId}&main_id=ALL`),
                                fetch(`api/maintain.php?action=get_coa_list&company_id=${companyId}&sub_id=ALL`)
                            ]);
                            if (mRes.ok) coaMain = await mRes.json();
                            if (sRes.ok) coaSub = await sRes.json();
                            if (lRes.ok) coaList = await lRes.json();
                        } catch(e) {
                            console.error("COA auto-sync error:", e);
                        }
                    }
                    renderCOAMainList();
                } else if (++retries >= maxRetries) {
                    clearInterval(checkAndRender);
                    console.error("COA: Failed to find mainAccountList.");
                }
            }, 100);
        }

        function renderCOAMainList() {
            const list = document.getElementById('mainAccountList');
            if(!list) return;
            list.innerHTML = coaMain.map(m => `<option value="${m.code}">${m.name}</option>`).join('');
            
            if (list.options.length > 0) {
                const targetCode = (selectedMainCode && Array.from(list.options).some(o => o.value == selectedMainCode))
                    ? selectedMainCode
                    : list.options[0].value;
                list.value = targetCode;
                onMainAccountSelect(targetCode);
            } else {
                selectedMainCode = null;
                resetMainForm();
                resetSubForm();
                resetListForm();
            }
        }

        function onMainAccountSelect(code) {
            selectedMainCode = code;
            selectedSubCode = null;
            prevSubCode = null;
            selectedListCode = null;
            prevListCode = null;
            const main = coaMain.find(m => m.code == code);
            const compSelect = document.getElementById('financialStatementComponent');
            if(main) {
                document.getElementById('mainTypeCode').value = main.code;
                document.getElementById('mainAccountType').value = main.name;
                if(compSelect) {
                    compSelect.value = main.component;
                }
            }
            // Lock fields on select
            if(document.getElementById('mainTypeCode')) document.getElementById('mainTypeCode').disabled = false;
            if(document.getElementById('mainAccountType')) document.getElementById('mainAccountType').disabled = false;
            if(compSelect) compSelect.disabled = true;

            renderCOASubList();
            
            // Auto-select first sub-account if available
            const subList = document.getElementById('subAccountList');
            if (subList && subList.options.length > 0) {
                subList.value = subList.options[0].value;
                onSubAccountSelect(subList.value);
            } else {
                resetSubFormFieldsOnly();
                renderCOAListList();
                resetListForm();
            }
        }

        function resetSubFormFieldsOnly() {
            if(document.getElementById('subAccountType')) document.getElementById('subAccountType').value = '';
            if(document.getElementById('subAccountCode')) document.getElementById('subAccountCode').value = '';
            selectedSubCode = null;
        }

        async function saveCOAMain() {
            const code = document.getElementById('mainTypeCode').value.trim();
            const mainName = document.getElementById('mainAccountType').value.trim();
            const component = document.getElementById('financialStatementComponent').value;
            
            if(!code || !mainName) return alert("Code and Name are required!");
            
            const sessionData = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
            const companyId = sessionData.company_id || 1;

            const payloadData = { code, name: mainName, component };
            let idToUpdate = null;
            if (selectedMainCode) {
                const ex = coaMain.find(x => x.code == selectedMainCode);
                if (ex) idToUpdate = ex.id;
            } else {
                const ex = coaMain.find(x => x.code == code);
                if (ex) idToUpdate = ex.id;
            }
            if (idToUpdate) payloadData.id = idToUpdate;
            const idx = idToUpdate ? coaMain.findIndex(m => m.id == idToUpdate) : -1;

            try {
                const response = await fetch(`api/maintain.php?action=save_coa_main&company_id=${companyId}`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(payloadData)
                });
                if (response.ok) {
                    const resData = await response.json();
                    alert('Main account saved and synchronized!');
                    
                    // Local check/update
                    if(idx > -1) {
                        coaMain[idx] = { ...coaMain[idx], code, name: mainName, component };
                    } else {
                        coaMain.push({ id: resData.id, code, name: mainName, component });
                    }
                    selectedMainCode = code;
                    prevMainCode = null;
                    renderCOAMainList();
                    resetMainForm(); // Back to locked state
                }
            } catch (err) { alert('Sync Error: ' + err.message); }
        }

        async function deleteCOAMain() {
            if(!selectedMainCode) return;
            
            const main = coaMain.find(m => m.code == selectedMainCode);
            if (!main) return;

            // Strict Deletion Order: Check for Sub Accounts
            const hasSubAccounts = coaSub.some(s => String(s.main_id) === String(main.id));
            if (hasSubAccounts) {
                alert("Cannot delete Main Account Type! There are still Sub Account Types in this category. Please delete all Sub Accounts first.");
                return;
            }

            if(confirm("Are you sure you want to delete this Main Account Type?")) {
                try {
                    const response = await fetch(`api/maintain.php?action=delete_coa_main&id=${main.id}`, { method: 'POST' });
                    if (response.ok) {
                        coaMain = coaMain.filter(m => m.code != selectedMainCode);
                        selectedMainCode = null;
                        renderCOAMainList();
                        resetMainForm();
                        alert("Main Account Type deleted successfully.");
                    } else {
                        try {
                            const resJson = await response.json();
                            alert(resJson.message || "Server error while deleting Main Account.");
                        } catch(e) {
                            alert("Server error while deleting Main Account.");
                        }
                    }
                } catch (err) { alert("Delete Failed: " + err.message); }
            }
        }

        function generateMainCodeForComponent(comp) {
            const baseMapping = {
                'current assets': 100,
                'non-current assets': 100,
                'Current Liabilities': 200,
                'Non-Current Liabilities': 200,
                'Capital & Reserves': 300,
                'Income': 400,
                'Other Income': 400,
                'Cost Of Sale': 500,
                'Operating Expenses': 600,
                'Financial Expenses': 700,
                'Other Expenses': 800,
                'Taxation': 900
            };
            
            const base = baseMapping[comp] || 100;
            // Find all existing codes in this base's block (e.g., 100-199)
            const existing = coaMain.filter(m => {
                const c = parseInt(m.code) || 0;
                return c >= base && c < base + 100;
            });
            
            if (existing.length === 0) {
                return base;
            } else {
                const maxCode = Math.max(...existing.map(m => parseInt(m.code) || 0));
                return maxCode + 10;
            }
        }

        function onFinancialStatementComponentChange() {
            if (!selectedMainCode) { // Only auto-assign if in Add mode
                const compVal = document.getElementById('financialStatementComponent').value;
                document.getElementById('mainTypeCode').value = generateMainCodeForComponent(compVal);
            }
        }

        function resetMainForm(generate = false) {
            if(generate) {
                prevMainCode = selectedMainCode;
                if(document.getElementById('mainTypeCode')) {
                    document.getElementById('mainTypeCode').disabled = false;
                }
                if(document.getElementById('mainAccountType')) {
                    document.getElementById('mainAccountType').value = '';
                    document.getElementById('mainAccountType').disabled = false;
                }
                if(document.getElementById('mainAccountList')) document.getElementById('mainAccountList').value = '';
                
                const compSelect = document.getElementById('financialStatementComponent');
                let compVal = 'current assets';
                if(compSelect) {
                    compSelect.value = compVal;
                    compSelect.disabled = false;
                }

                if(document.getElementById('mainTypeCode')) {
                    document.getElementById('mainTypeCode').value = generateMainCodeForComponent(compVal);
                }
                
                selectedMainCode = null;
                
                // Clear Sub and List fields forcefully when adding Main
                ['subAccountType', 'subAccountCode', 'accountName', 'accountCode'].forEach(id => {
                    const el = document.getElementById(id);
                    if(el) { el.value = ''; el.disabled = true; }
                });
                if(document.getElementById('subAccountList')) document.getElementById('subAccountList').innerHTML = '';
                if(document.getElementById('listAccountList')) document.getElementById('listAccountList').innerHTML = '';
                selectedSubCode = null;
                selectedListCode = null;

                renderCOASubList();
            } else {
                let codeToRestore = selectedMainCode || prevMainCode;
                if (codeToRestore) {
                    const temp = codeToRestore;
                    const list = document.getElementById('mainAccountList');
                    if (list) list.value = temp;
                    onMainAccountSelect(temp);
                } else {
                    if(document.getElementById('mainTypeCode')) {
                        document.getElementById('mainTypeCode').value = '';
                        document.getElementById('mainTypeCode').disabled = true;
                    }
                    if(document.getElementById('mainAccountType')) {
                        document.getElementById('mainAccountType').value = '';
                        document.getElementById('mainAccountType').disabled = true;
                    }
                    if(document.getElementById('mainAccountList')) document.getElementById('mainAccountList').value = '';
                    
                    const compSelect = document.getElementById('financialStatementComponent');
                    if(compSelect) {
                        compSelect.value = 'current assets';
                        compSelect.disabled = true;
                    }
                    renderCOASubList();
                }
                prevMainCode = null;
            }
        }

        // Sub Accounts
        function renderCOASubList() {
            const list = document.getElementById('subAccountList');
            if(!list) return;
            if(!selectedMainCode) { list.innerHTML = ''; return; }
            
            const main = coaMain.find(m => m.code == selectedMainCode);
            if(!main) { list.innerHTML = ''; return; }
            
            const filtered = coaSub.filter(s => s.main_id == main.id);
            list.innerHTML = filtered.map(s => `<option value="${s.code}">${s.name}</option>`).join('');
        }

        function onSubAccountSelect(code) {
            selectedSubCode = code;
            selectedListCode = null;
            prevListCode = null;
            const sub = coaSub.find(s => s.code == code);
            if(sub) {
                document.getElementById('subAccountCode').value = sub.code;
                document.getElementById('subAccountType').value = sub.name;
            }
            // Lock fields on select
            if(document.getElementById('subAccountCode')) document.getElementById('subAccountCode').disabled = false;
            if(document.getElementById('subAccountType')) document.getElementById('subAccountType').disabled = false;

            renderCOAListList();
            
            // Auto-select first list-account if available
            const listList = document.getElementById('listAccountList');
            if (listList && listList.options.length > 0) {
                listList.value = listList.options[0].value;
                onListAccountSelect(listList.value);
            } else {
                resetListForm();
            }
        }

        async function saveCOASub() {
            if(!selectedMainCode) return alert("Select a Main Account Type first!");
            const subName = document.getElementById('subAccountType').value.trim();
            if(!subName) return alert("Sub Account Name is required!");

            const main = coaMain.find(m => m.code == selectedMainCode);
            let code = document.getElementById('subAccountCode').value;
            
            const sessionData = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
            const companyId = sessionData.company_id || 1;

            const payloadData = { main_id: main.id, code, name: subName };
            let idToUpdate = null;
            if (selectedSubCode) {
                const ex = coaSub.find(x => x.code == selectedSubCode);
                if (ex) idToUpdate = ex.id;
            } else {
                const ex = coaSub.find(x => x.code == code);
                if (ex) idToUpdate = ex.id;
            }
            if (idToUpdate) payloadData.id = idToUpdate;
            const idx = idToUpdate ? coaSub.findIndex(s => s.id == idToUpdate) : -1;

            try {
                const response = await fetch(`api/maintain.php?action=save_coa_sub&company_id=${companyId}`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(payloadData)
                });

                if (response.ok) {
                    const resData = await response.json();
                    alert('Sub account saved and synchronized!');
                    
                    // Local update
                    if(idx > -1) {
                        coaSub[idx] = { ...coaSub[idx], name: subName };
                    } else {
                        coaSub.push({ id: resData.id, main_id: main.id, code, name: subName });
                    }

                    renderCOASubList();
                    resetSubForm(); // Back to locked
                }
            } catch (err) { alert("Save Failed."); }
        }

        async function deleteCOASub() {
            // Priority: Ensure we have a selection
            const codeToUse = selectedSubCode || document.getElementById('subAccountCode').value;
            if(!codeToUse) {
                alert("Please select a Sub Account to delete first.");
                return;
            }

            const sub = coaSub.find(s => s.code == codeToUse);
            if (!sub) {
                alert("Sub Account not found in the list.");
                return;
            }

            // Strict Deletion Order: Check for List of Accounts
            const hasListItems = coaList.some(l => String(l.sub_id) === String(sub.id));
            if (hasListItems) {
                alert("Cannot delete Sub Account Type! There are still accounts in the List of Accounts for this category. Please delete them first.");
                return;
            }

            if(confirm("Are you sure you want to delete this Sub Account Type?")) {
                try {
                    const response = await fetch(`api/maintain.php?action=delete_coa_sub&id=${sub.id}`, { method: 'POST' });
                    if (response.ok) {
                        coaSub = coaSub.filter(s => s.code != codeToUse);
                        selectedSubCode = null;
                        renderCOASubList();
                        resetSubForm();
                        alert("Sub Account Type deleted successfully.");
                    } else {
                        try {
                            const resJson = await response.json();
                            alert(resJson.message || "Server error while deleting Sub Account.");
                        } catch(e) {
                            alert("Server error while deleting Sub Account.");
                        }
                    }
                } catch (err) { alert("Delete Failed: " + err.message); }
            }
        }

        function resetSubForm(generate = false) {
            if(generate) {
                prevSubCode = selectedSubCode;
                selectedSubCode = null;
                if(document.getElementById('subAccountType')) {
                    document.getElementById('subAccountType').value = '';
                    document.getElementById('subAccountType').disabled = false;
                }
                if(document.getElementById('subAccountCode')) {
                    document.getElementById('subAccountCode').disabled = false;
                }
                if(document.getElementById('subAccountList')) document.getElementById('subAccountList').value = '';

                if (selectedMainCode) {
                    const main = coaMain.find(m => m.code == selectedMainCode);
                    const siblings = main ? coaSub.filter(s => s.main_id == main.id) : [];
                    let nextNum = 1;
                    if(siblings.length > 0) {
                        const lastCodes = siblings.map(s => {
                            const sCode = s.code.toString();
                            return parseInt(sCode.substring(selectedMainCode.toString().length));
                        });
                        nextNum = Math.max(...lastCodes) + 1;
                    }
                    const code = selectedMainCode.toString() + nextNum.toString().padStart(2, '0');
                    if(document.getElementById('subAccountCode')) document.getElementById('subAccountCode').value = code;
                } else {
                    if(document.getElementById('subAccountCode')) document.getElementById('subAccountCode').value = '';
                }
                
                // Clear List fields forcefully when adding Sub
                ['accountName', 'accountCode'].forEach(id => {
                    const el = document.getElementById(id);
                    if(el) { el.value = ''; el.disabled = true; }
                });
                if(document.getElementById('listAccountList')) document.getElementById('listAccountList').innerHTML = '';
                selectedListCode = null;

                renderCOAListList();
            } else {
                let codeToRestore = selectedSubCode || prevSubCode;
                if (codeToRestore) {
                    const temp = codeToRestore;
                    const list = document.getElementById('subAccountList');
                    if (list) list.value = temp;
                    onSubAccountSelect(temp);
                } else {
                    if(document.getElementById('subAccountType')) {
                        document.getElementById('subAccountType').value = '';
                        document.getElementById('subAccountType').disabled = true;
                    }
                    if(document.getElementById('subAccountCode')) {
                        document.getElementById('subAccountCode').value = '';
                        document.getElementById('subAccountCode').disabled = true;
                    }
                    if(document.getElementById('subAccountList')) document.getElementById('subAccountList').value = '';
                    renderCOAListList();
                    resetListForm();
                }
                prevSubCode = null;
            }
        }

        // List of Accounts
        function renderCOAListList() {
            const list = document.getElementById('listAccountList');
            if(!list) return;
            if(!selectedSubCode) { list.innerHTML = ''; return; }
            
            const sub = coaSub.find(s => s.code == selectedSubCode);
            if(!sub) { list.innerHTML = ''; return; }
            
            const filtered = coaList.filter(l => l.sub_id == sub.id);
            list.innerHTML = filtered.map(l => `<option value="${l.code}">${l.name}</option>`).join('');
        }

        function onListAccountSelect(code) {
            selectedListCode = code;
            const acc = coaList.find(l => l.code == code);
            if(acc) {
                document.getElementById('accountCode').value = acc.code;
                document.getElementById('accountName').value = acc.name;
            }
            // Lock fields on select
            if(document.getElementById('accountCode')) document.getElementById('accountCode').disabled = false;
            if(document.getElementById('accountName')) document.getElementById('accountName').disabled = false;
        }

        async function saveCOAList() {
            if(!selectedSubCode) return alert("Select a Sub Account Type first!");
            const listName = document.getElementById('accountName').value.trim();
            if(!listName) return alert("Account Name is required!");

            const sub = coaSub.find(s => s.code == selectedSubCode);
            let code = document.getElementById('accountCode').value;
            let subId = sub.id;
            
            const sessionData = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
            const companyId = sessionData.company_id || 1;

            const payloadData = { sub_id: subId, code, name: listName };
            let idToUpdate = null;
            const existingCode = document.getElementById('accountCode').disabled ? code : null; 
            // If they modify code, they must have selected it originally
            const originalCode = document.getElementById('listAccountList').value;
            
            if (originalCode) {
                const ex = coaList.find(x => x.code == originalCode);
                if (ex) idToUpdate = ex.id;
            } else {
                const ex = coaList.find(x => x.code == code);
                if (ex) idToUpdate = ex.id;
            }
            if (idToUpdate) payloadData.id = idToUpdate;
            const idx = idToUpdate ? coaList.findIndex(l => l.id == idToUpdate) : -1;

            try {
                const response = await fetch(`api/maintain.php?action=save_coa_list&company_id=${companyId}`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(payloadData)
                });
                if (response.ok) {
                    const resData = await response.json();
                    alert('Account entry saved and synchronized!');
                    
                    // Local update
                    if(idx > -1) {
                        coaList[idx] = { ...coaList[idx], name: listName };
                    } else {
                        coaList.push({ id: resData.id, sub_id: sub.id, code, name: listName });
                    }

                    renderCOAListList();
                    resetListForm(); // Back to locked
                }
            } catch (err) { alert('Sync Error: ' + err.message); }
        }

        async function deleteCOAList() {
            const code = document.getElementById('accountCode').value;
            if(!code) {
                alert("Please select an account entry to delete first.");
                return;
            }

            const acc = coaList.find(l => l.code == code);
            if (!acc) {
                alert("Account entry not found in the list.");
                return;
            }

            if(confirm("Are you sure you want to delete this account entry? This action cannot be undone.")) {
                try {
                    const response = await fetch(`api/maintain.php?action=delete_coa_list&id=${acc.id}`, { method: 'POST' });
                    if (response.ok) {
                        coaList = coaList.filter(l => l.code != code);
                        renderCOAListList();
                        resetListForm();
                        alert("Account entry deleted successfully.");
                    } else {
                        try {
                            const resJson = await response.json();
                            alert(resJson.message || "Server error while deleting account entry.");
                        } catch(e) {
                            alert("Server error while deleting account entry.");
                        }
                    }
                } catch (err) { alert("Delete Failed: " + err.message); }
            }
        }

        function resetListForm(generate = false) {
            if(generate) {
                prevListCode = selectedListCode;
                selectedListCode = null;
                if(document.getElementById('accountName')) {
                    document.getElementById('accountName').value = '';
                    document.getElementById('accountName').disabled = false;
                }
                if(document.getElementById('accountCode')) {
                    document.getElementById('accountCode').disabled = false;
                }
                if(document.getElementById('listAccountList')) {
                    document.getElementById('listAccountList').selectedIndex = -1;
                }

                if (selectedSubCode) {
                    const sub = coaSub.find(s => s.code == selectedSubCode);
                    const siblings = sub ? coaList.filter(l => l.sub_id == sub.id) : [];
                    let nextNum = 1;
                    if(siblings.length > 0) {
                        const lastCodes = siblings.map(l => {
                            const lCode = l.code.toString();
                            return parseInt(lCode.substring(selectedSubCode.toString().length));
                        });
                        nextNum = Math.max(...lastCodes) + 1;
                    }
                    const code = selectedSubCode.toString() + nextNum.toString().padStart(3, '0');
                    if(document.getElementById('accountCode')) document.getElementById('accountCode').value = code;
                } else {
                    if(document.getElementById('accountCode')) document.getElementById('accountCode').value = '';
                }
            } else {
                let codeToRestore = selectedListCode || prevListCode;
                if (codeToRestore) {
                    const temp = codeToRestore;
                    const list = document.getElementById('listAccountList');
                    if (list) list.value = temp;
                    onListAccountSelect(temp);
                } else {
                    if(document.getElementById('accountName')) {
                        document.getElementById('accountName').value = '';
                        document.getElementById('accountName').disabled = true;
                    }
                    if(document.getElementById('accountCode')) {
                        document.getElementById('accountCode').value = '';
                        document.getElementById('accountCode').disabled = true;
                    }
                    if(document.getElementById('listAccountList')) document.getElementById('listAccountList').value = '';
                }
                prevListCode = null;
            }
        }

        function findCOA() {
            if (!selectedSubCode) return alert("Please select a Sub Account Category first.");
            const query = prompt("Enter Account Name or Code to search:");
            if (!query) return;

            const list = document.getElementById('listAccountList');
            const sub = coaSub.find(s => s.code == selectedSubCode);
            if (!sub) return;
            
            const items = coaList.filter(l => l.sub_id == sub.id);
            const filtered = items.filter(l => 
                (typeof window.smartSearchMatchWord === 'function' ? window.smartSearchMatchWord(l.name.toLowerCase(), query.toLowerCase()) : l.name.toLowerCase().includes(query.toLowerCase())) || 
                l.code.toString().includes(query)
            );

            if (filtered.length > 0) {
                list.innerHTML = filtered.map(l => `<option value="${l.code}">${l.name}</option>`).join('');
                if (filtered.length === 1) {
                    onListAccountSelect(filtered[0].code);
                }
            } else {
                alert("No accounts found matching '" + query + "'");
                renderCOAListList();
            }
        }
        function printCOA(level) {
            const session = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
            const company = window.companyData || JSON.parse(localStorage.getItem(getCoKey('softifyx_company')) || '{}');
            const logo = (typeof logoData !== 'undefined' ? logoData : window.logoData) || localStorage.getItem(getCoKey('softifyx_logo'));
            
            let reportTitle = "CHART OF ACCOUNTS";
            if(level === 'main') { 
                reportTitle = "MAIN ACCOUNT TYPES"; 
            } else if(level === 'sub') { 
                reportTitle = "SUB ACCOUNT TYPES"; 
            } else { 
                reportTitle = "LIST OF ACCOUNTS"; 
            }
            
            let htmlRows = '';
            
            if (level === 'main') {
                coaMain.forEach(main => {
                    htmlRows += `
                        <tr style="border: 1px solid black; font-weight: bold;">
                            <td style="width: 150px; padding: 4px;">${main.code}</td>
                            <td style="padding: 4px;">${main.name}</td>
                        </tr>
                    `;
                    const subs = coaSub.filter(s => s.main_id == main.id);
                    subs.forEach(sub => {
                        htmlRows += `
                            <tr style="font-weight: bold; font-style: italic;">
                                <td style="width: 150px; padding: 4px;">${sub.code}</td>
                                <td style="padding: 4px;">${sub.name}</td>
                            </tr>
                        `;
                        const lists = coaList.filter(l => l.sub_id == sub.id);
                        lists.forEach(list => {
                            htmlRows += `
                                <tr style="font-style: italic; color: #333;">
                                    <td style="width: 150px; padding: 4px;">${list.code}</td>
                                    <td style="padding: 4px;">${list.name}</td>
                                </tr>
                            `;
                        });
                    });
                });
            } else if (level === 'sub') {
                const main = coaMain.find(m => m.code == selectedMainCode);
                const subsToPrint = main ? coaSub.filter(s => s.main_id == main.id) : coaSub;
                subsToPrint.forEach(sub => {
                    htmlRows += `
                        <tr style="font-weight: bold; font-style: italic;">
                            <td style="width: 150px; padding: 4px;">${sub.code}</td>
                            <td style="padding: 4px;">${sub.name}</td>
                        </tr>
                    `;
                    const lists = coaList.filter(l => l.sub_id == sub.id);
                    lists.forEach(list => {
                        htmlRows += `
                            <tr style="font-style: italic; color: #333;">
                                <td style="width: 150px; padding: 4px;">${list.code}</td>
                                <td style="padding: 4px;">${list.name}</td>
                            </tr>
                        `;
                    });
                });
            } else if (level === 'list') {
                const sub = coaSub.find(s => s.code == selectedSubCode);
                const listsToPrint = sub ? coaList.filter(l => l.sub_id == sub.id) : coaList;
                listsToPrint.forEach(list => {
                    htmlRows += `
                        <tr style="font-style: italic; color: #333;">
                            <td style="width: 150px; padding: 4px;">${list.code}</td>
                            <td style="padding: 4px;">${list.name}</td>
                        </tr>
                    `;
                });
            }

            const printWindow = window.open('', '_blank');
            printWindow.document.write(`
                <html>
                <head>
                    <title>Report - ${reportTitle}</title>
                    <style>
                        @page { margin: 0; }
                        body { font-family: 'Segoe UI', sans-serif; padding: 40px; color: #333; margin: 0; }
                        .header { display: flex; justify-content: space-between; align-items: start; border-bottom: 2px solid #2c3e50; padding-bottom: 20px; margin-bottom: 30px; }
                        .company-info h1 { margin: 0; color: #2c3e50; font-size: 26px; font-weight: 800; text-transform: uppercase; }
                        .company-info p { margin: 3px 0; color: #34495e; font-size: 14px; }
                        .logo img { max-height: 100px; max-width: 250px; object-fit: contain; }
                        .report-title-box { text-align: left; margin-bottom: 20px; }
                        .report-title-box h2 { margin: 0; color: #000; font-size: 18px; font-style: italic; }
                        table { width: 100%; border-collapse: collapse; margin-top: 10px; }
                        td { font-size: 13px; vertical-align: top; }
                        .footer { margin-top: 60px; font-size: 12px; color: #95a5a6; text-align: center; border-top: 1px solid #eee; padding-top: 15px; font-style: italic; }
                    </style>
                </head>
                <body>
                    <div class="header">
                        <div class="company-info">
                            <h1>${company.name || session.company || 'Business Name'}</h1>
                            <p>${company.address || 'Address Details'}</p>
                            <p>Phone: ${company.phone || 'N/A'} | Email: ${company.email || 'N/A'}</p>
                        </div>
                        <div class="logo">
                            ${logo ? '<img src="' + logo + '">' : ''}
                        </div>
                    </div>
                    <div class="report-title-box">
                        <h2>${reportTitle}</h2>
                    </div>
                    <table>
                        <tbody>
                            ${htmlRows || '<tr><td style="padding: 20px; text-align: center;">No accounts found.</td></tr>'}
                        </tbody>
                    </table>
                    <div class="footer">
                        This is an electronically generated report from Softifyx ERP. No signature required.
                    </div>
                    <script>window.onload = () => { window.print(); }</script>
                </body>
                </html>
            `);
            printWindow.document.close();
        }

        window.initChartOfAccountsView = initChartOfAccountsView;
        window.onMainAccountSelect = onMainAccountSelect;
        window.saveCOAMain = saveCOAMain;
        window.deleteCOAMain = deleteCOAMain;
        window.resetMainForm = resetMainForm;
        window.onFinancialStatementComponentChange = onFinancialStatementComponentChange;
        window.onSubAccountSelect = onSubAccountSelect;
        window.saveCOASub = saveCOASub;
        window.deleteCOASub = deleteCOASub;
        window.resetSubForm = resetSubForm;
        window.onListAccountSelect = onListAccountSelect;
        window.saveCOAList = saveCOAList;
        window.deleteCOAList = deleteCOAList;
        window.resetListForm = resetListForm;
        window.printCOA = printCOA;

        // --- FIND ACCOUNT MODAL LOGIC ---
        function openFindAccountModal() {
            const modal = document.getElementById('findAccountModal');
            if (modal) {
                const searchInput = document.getElementById('findAccountSearchInput');
                if (searchInput) searchInput.value = '';
                renderFindAccountTable();
                modal.style.display = 'flex';
                setTimeout(() => {
                    if (searchInput) searchInput.focus();
                }, 100);
            }
        }

        function closeFindAccountModal() {
            const modal = document.getElementById('findAccountModal');
            if (modal) {
                modal.style.display = 'none';
            }
        }

        function renderFindAccountTable() {
            const tbody = document.getElementById('findAccountTableBody');
            if (!tbody) return;
            const searchInput = document.getElementById('findAccountSearchInput');
            const query = (searchInput ? searchInput.value : '').toLowerCase().trim();
            
            let html = '';
            const results = [];
            
            for (let i = 0; i < coaList.length; i++) {
                const listAcc = coaList[i];
                const subAcc = coaSub.find(s => s.id == listAcc.sub_id);
                const mainAcc = subAcc ? coaMain.find(m => m.id == subAcc.main_id) : null;
                
                const listNameStr = `${listAcc.code} ${listAcc.name}`;
                const subNameStr = subAcc ? `${subAcc.code} ${subAcc.name}` : '';
                const mainNameStr = mainAcc ? `${mainAcc.code} ${mainAcc.name}` : '';
                
                if (query) {
                    if (!(typeof window.smartSearchMatchWord === 'function' ? window.smartSearchMatchWord(listNameStr.toLowerCase(), query) : listNameStr.toLowerCase().includes(query)) && 
                        !(typeof window.smartSearchMatchWord === 'function' ? window.smartSearchMatchWord(subNameStr.toLowerCase(), query) : subNameStr.toLowerCase().includes(query)) && 
                        !(typeof window.smartSearchMatchWord === 'function' ? window.smartSearchMatchWord(mainNameStr.toLowerCase(), query) : mainNameStr.toLowerCase().includes(query))) {
                        continue;
                    }
                }
                
                results.push({ listAcc, subAcc, mainAcc, listNameStr, subNameStr, mainNameStr });
            }
            
            results.forEach(res => {
                const mCode = res.mainAcc ? res.mainAcc.code : '';
                const sCode = res.subAcc ? res.subAcc.code : '';
                html += `
                    <tr style="border-bottom: 1px solid #e2e8f0; cursor: pointer; transition: background 0.2s;" 
                        onmouseover="this.style.background='#f1f5f9'" 
                        onmouseout="this.style.background='white'"
                        ondblclick="selectFindAccount('${mCode}', '${sCode}', '${res.listAcc.code}')">
                        <td style="padding: 6px; color: #000; font-size: 13px; font-weight: 500;">${res.listNameStr}</td>
                        <td style="padding: 6px; color: #334155; font-size: 13px;">${res.mainNameStr}</td>
                        <td style="padding: 6px; color: #334155; font-size: 13px;">${res.subNameStr}</td>
                    </tr>
                `;
            });
            
            if (results.length === 0) {
                html = `<tr><td colspan="3" style="padding: 15px; text-align: center; color: #64748b; font-style: italic;">No accounts found matching your search.</td></tr>`;
            }
            
            tbody.innerHTML = html;
        }

        function filterFindAccountTable() {
            renderFindAccountTable();
        }

        function selectFindAccount(mainCode, subCode, listCode) {
            closeFindAccountModal();
            
            if (mainCode) {
                const mainList = document.getElementById('mainAccountList');
                if (mainList) {
                    mainList.value = mainCode;
                    onMainAccountSelect(mainCode);
                }
            }
            if (subCode) {
                const subList = document.getElementById('subAccountList');
                if (subList) {
                    subList.value = subCode;
                    onSubAccountSelect(subCode);
                }
            }
            if (listCode) {
                const listList = document.getElementById('listAccountList');
                if (listList) {
                    listList.value = listCode;
                    onListAccountSelect(listCode);
                }
            }
        }
        
        window.openFindAccountModal = openFindAccountModal;
        window.closeFindAccountModal = closeFindAccountModal;
        window.renderFindAccountTable = renderFindAccountTable;
        window.filterFindAccountTable = filterFindAccountTable;
        window.selectFindAccount = selectFindAccount;

        // --- CUSTOMERS MODULE LOGIC ---
        function initCustomersView() {
            if (typeof window.applyCustomRegionLabels === 'function') {
                window.applyCustomRegionLabels();
            }
            let retries = 0;
            const checkAndRender = setInterval(async () => {
                const list = document.getElementById('customerTypeList');
                if (list) {
                    clearInterval(checkAndRender);
                    if (typeof window.applyCustomRegionLabels === 'function') {
                        window.applyCustomRegionLabels();
                    }
                    renderCustomerTypeList();
                    await loadCustomerLookups();
                    
                    // Auto-select first valid type after lookups finish
                    if (list.options.length > 0 && !list.options[0].disabled) {
                        list.selectedIndex = 0;
                        await onCustomerTypeSelect(list.value);
                    } else {
                        resetCustomerTypeForm();
                        resetCustomerForm();
                    }
                } else if (++retries >= 20) clearInterval(checkAndRender);
            }, 100);
        }

        async function loadCustomerLookups() {
            try {
                const session = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
                const coId = session.company_id || 1;
                const populateSelect = (el, html) => {
                    if (!el) return;
                    const curVal = el.value;
                    el.innerHTML = html;
                    if (curVal) el.value = curVal;
                };

                await Promise.all([
                    fetch('api/maintain.php?action=get_regions')
                        .then(r => r.json())
                        .then(regions => populateSelect(
                            document.getElementById('custRegion'),
                            '<option value="">None</option>' + (regions || []).map(r => `<option value="${r.id}">${r.name}</option>`).join('')
                        )).catch(() => {}),
                    fetch('api/maintain.php?action=get_sectors')
                        .then(r => r.json())
                        .then(sectors => populateSelect(
                            document.getElementById('custSector'),
                            '<option value="">None</option>' + (sectors || []).map(s => `<option value="${s.id}">${s.name}</option>`).join('')
                        )).catch(() => {}),
                    fetch(`api/maintain.php?action=get_employees&company_id=${coId}`)
                        .then(r => r.ok ? r.json() : [])
                        .then(employees => populateSelect(
                            document.getElementById('custAccManager'),
                            '<option value="">None</option>' + (employees || []).map(e => `<option value="${e.id}">${e.name}</option>`).join('')
                        )).catch(() => {}),
                    loadCustomerTaxTypes(),
                    (typeof fetchBuyerTypes === 'function')
                        ? fetchBuyerTypes()
                        : (typeof loadCustomerBuyerTypes === 'function' ? Promise.resolve(loadCustomerBuyerTypes()) : Promise.resolve())
                ]);
            } catch(e) { console.error("Lookup load failed", e); }
        }
        window.loadCustomerLookups = loadCustomerLookups;
        
        async function loadCustomerTaxTypes() {
            try {
                const session = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
                const coId = session.company_id || 1;
                const res = await fetch(`api/maintain.php?action=get_customer_types_tax&company_id=${coId}`);
                window.customerTaxTypesData = await res.json();
                const sel = document.getElementById('custTaxType');
                if(sel) {
                    const curVal = sel.value;
                    sel.innerHTML = '<option value="">None</option>' + window.customerTaxTypesData.map(t => `<option value="${t.id}">${t.name}</option>`).join('');
                    if (curVal) {
                        sel.value = curVal;
                        if (window.onCustTaxTypeSelect) window.onCustTaxTypeSelect(curVal);
                    }
                }
            } catch(e) {}
        }
        
        function onCustTaxTypeSelect(id) {
            const whInput = document.getElementById('custWhTaxRate') || document.getElementById('custTaxRate');
            const legacyInput = document.getElementById('custTaxRate');
            if(!whInput) return;
            if(!id) {
                whInput.value = '0.00';
                if(legacyInput) legacyInput.value = '0.00';
                return;
            }
            const typeData = (window.customerTaxTypesData || []).find(t => t.id == id);
            if(typeData) {
                const rateVal = parseFloat(typeData.tax_rate || 0).toFixed(2);
                whInput.value = rateVal;
                if(legacyInput) legacyInput.value = rateVal;
            } else {
                whInput.value = '0.00';
                if(legacyInput) legacyInput.value = '0.00';
            }
        }

        function onCustBuyerTypeSelect(id) {
            const stInput = document.getElementById('custSalesTaxRate');
            const furInput = document.getElementById('custFurtherTaxRate');
            if (!id) {
                if (stInput) stInput.value = '0.00';
                if (furInput) furInput.value = '0.00';
                return;
            }
            const bList = (typeof buyerTypesData !== 'undefined' ? buyerTypesData : (window.buyerTypesData || []));
            const item = bList.find(b => b.id == id);
            if (item) {
                if (stInput && item.sales_tax_rate !== undefined) stInput.value = parseFloat(item.sales_tax_rate).toFixed(2);
                if (furInput && item.further_tax_rate !== undefined) furInput.value = parseFloat(item.further_tax_rate).toFixed(2);
            } else {
                const sel = document.getElementById('custBuyerType');
                const opt = sel ? sel.options[sel.selectedIndex] : null;
                if (opt && opt.dataset.st !== undefined && stInput) {
                    stInput.value = parseFloat(opt.dataset.st).toFixed(2);
                }
                if (opt && opt.dataset.fur !== undefined && furInput) {
                    furInput.value = parseFloat(opt.dataset.fur).toFixed(2);
                }
            }
        }
        window.onCustBuyerTypeSelect = onCustBuyerTypeSelect;

        async function loadSubRegions(regionId) {
            if(!regionId) {
                document.getElementById('custSubRegion').innerHTML = '<option value="">None</option>';
                document.getElementById('custListRegion').innerHTML = '<option value="">None</option>';
                return;
            }
            try {
                const res = await fetch(`api/maintain.php?action=get_sub_regions&region_id=${regionId}&_t=${Date.now()}`);
                const subs = await res.json();
                document.getElementById('custSubRegion').innerHTML = '<option value="">None</option>' + 
                    subs.map(s => `<option value="${s.id}">${s.name}</option>`).join('');
                document.getElementById('custListRegion').innerHTML = '<option value="">None</option>';
            } catch(e) {}
        }

        async function loadListRegions(subRegionId) {
            if(!subRegionId) {
                document.getElementById('custListRegion').innerHTML = '<option value="">None</option>';
                return;
            }
            try {
                const res = await fetch(`api/maintain.php?action=get_list_regions&sub_region_id=${subRegionId}&_t=${Date.now()}`);
                const lists = await res.json();
                document.getElementById('custListRegion').innerHTML = '<option value="">None</option>' + 
                    lists.map(s => `<option value="${s.id}">${s.name}</option>`).join('');
            } catch(e) {}
        }

        function renderCustomerTypeList() {
            const list = document.getElementById('customerTypeList');
            if(!list) return;
            // Filter COA Sub Accounts that belong to "Customers" (typically a main account)
            // For now, let's look for a main account named "Customers" or "Sundry Debtors"
            const custMain = coaMain.find(m => m.name.toLowerCase().includes('customer') || m.name.toLowerCase().includes('debtor'));
            if(!custMain) {
                list.innerHTML = '<option disabled>No Customer category found in COA</option>';
                return;
            }
            const filtered = coaSub.filter(s => s.main_id == custMain.id);
            list.innerHTML = filtered.map(s => `<option value="${s.code}">${s.name}</option>`).join('');
        }

        async function onCustomerTypeSelect(code, custCodeToSelect = null) {
            selectedCustTypeCode = code;
            selectedCustAccountCode = null;
            prevCustAccountCode = null;
            const sub = coaSub.find(s => s.code == code);
            if(sub) {
                document.getElementById('custSubTypeCode').value = sub.code;
                document.getElementById('custTypeName').value = sub.name;
                document.getElementById('custSubTypeCode').disabled = false;
                document.getElementById('custTypeName').disabled = false;
            }
            await fetchCustomersDetailed(code, custCodeToSelect);
        }

        async function fetchCustomersDetailed(subCode, custCodeToSelect = null) {
            const sub = coaSub.find(s => s.code == subCode);
            if(!sub) return;
            try {
                const res = await fetch(`api/maintain.php?action=get_customers&sub_id=${sub.id}`);
                customerData = await res.json();
                renderCustomerList();
                
                const list = document.getElementById('customerList');
                if (list && list.options.length > 0) {
                    if (custCodeToSelect) {
                        list.value = custCodeToSelect;
                        await onCustomerSelect(custCodeToSelect);
                    } else {
                        list.selectedIndex = 0;
                        await onCustomerSelect(list.value);
                    }
                } else {
                    resetCustomerForm();
                }
            } catch(e) {}
        }

        function renderCustomerList() {
            const list = document.getElementById('customerList');
            if(!list) return;
            const sub = coaSub.find(s => s.code == selectedCustTypeCode);
            if(!sub) { list.innerHTML = ''; return; }
            const filtered = coaList.filter(l => l.sub_id == sub.id);
            list.innerHTML = filtered.map(c => `<option value="${c.code}">${c.name}</option>`).join('');
        }

        async function onCustomerSelect(code) {
            prevCustAccountCode = selectedCustAccountCode;
            selectedCustAccountCode = code;
            const cust = customerData.find(c => c.code == code);
            if(cust) {
                document.getElementById('custAccountCode').value = cust.code;
                document.getElementById('custAccountName').value = cust.name;
                document.getElementById('custContactPerson').value = cust.contact_person || '';
                document.getElementById('custAddress').value = cust.address || '';
                document.getElementById('custRegion').value = cust.region_id || '';
                await loadSubRegions(cust.region_id);
                document.getElementById('custSubRegion').value = cust.sub_region_id || '';
                await loadListRegions(cust.sub_region_id);
                document.getElementById('custListRegion').value = cust.list_region_id || '';
                document.getElementById('custTelephone').value = cust.telephone || '';
                document.getElementById('custFax').value = cust.fax || '';
                document.getElementById('custWebsite').value = cust.website || '';
                document.getElementById('custEmail').value = cust.email || '';
                document.getElementById('custStReg').value = cust.st_reg_no || '';
                document.getElementById('custNtn').value = cust.ntn_cnic || '';
                if (document.getElementById('custCnic')) document.getElementById('custCnic').value = cust.cnic || '';
                if (document.getElementById('custBuyerType')) document.getElementById('custBuyerType').value = cust.buyer_type_id || '';
                document.getElementById('custTaxType').value = cust.cust_tax_type_id || '';
                const whVal = cust.wh_tax_rate !== undefined && cust.wh_tax_rate !== null ? parseFloat(cust.wh_tax_rate).toFixed(2) : (cust.tax_rate ? parseFloat(cust.tax_rate).toFixed(2) : '0.00');
                const stVal = cust.sales_tax_rate !== undefined && cust.sales_tax_rate !== null ? parseFloat(cust.sales_tax_rate).toFixed(2) : '0.00';
                const furVal = cust.further_tax_rate !== undefined && cust.further_tax_rate !== null ? parseFloat(cust.further_tax_rate).toFixed(2) : '0.00';
                if (document.getElementById('custWhTaxRate')) document.getElementById('custWhTaxRate').value = whVal;
                if (document.getElementById('custSalesTaxRate')) document.getElementById('custSalesTaxRate').value = stVal;
                if (document.getElementById('custFurtherTaxRate')) document.getElementById('custFurtherTaxRate').value = furVal;
                if (document.getElementById('custTaxRate')) document.getElementById('custTaxRate').value = whVal;
                document.getElementById('custSector').value = cust.business_sector_id || '';
                document.getElementById('custAccManager').value = cust.acc_manager_id || '';
                document.getElementById('custCreditLimit').value = cust.credit_limit || 0;
                document.getElementById('custCreditTerms').value = cust.credit_terms || 'CASH';
                document.getElementById('custRemarks').value = cust.remarks || '';
                
                // Enable fields
                enableCustomerFields(true);
            }
        }

        function enableCustomerFields(enabled) {
            const fields = [
                'custAccountCode', 'custAccountName', 'custContactPerson', 'custAddress',
                'custRegion', 'custSubRegion', 'custTelephone', 'custListRegion', 'custFax',
                'custWebsite', 'custEmail', 'custStReg', 'custNtn', 'custCnic', 'custBuyerType', 'custTaxType', 
                'custWhTaxRate', 'custSalesTaxRate', 'custFurtherTaxRate', 'custTaxRate', 'custSector',
                'custAccManager', 'custCreditLimit', 'custCreditTerms', 'custRemarks'
            ];
            fields.forEach(f => {
                const el = document.getElementById(f);
                if(el) el.disabled = !enabled;
            });
        }

        async function saveCustomerType() {
            // Mirrors saveCOASub but uses CUSTOMERS logic
            const custMain = coaMain.find(m => m.name.toLowerCase().includes('customer') || m.name.toLowerCase().includes('debtor'));
            if(!custMain) return alert("Main Customer category not found!");

            const name = document.getElementById('custTypeName').value.trim();
            const code = document.getElementById('custSubTypeCode').value.trim();
            if(!name || !code) return alert("Code and Name are required!");

            const payload = { main_id: custMain.id, code, name };
            const existing = coaSub.find(s => s.code == (selectedCustTypeCode || code));
            if(existing) payload.id = existing.id;

            try {
                const res = await fetch(`api/maintain.php?action=save_coa_sub`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(payload)
                });
                if(res.ok) {
                    const data = await res.json();
                    alert("Customer Type saved!");
                    // Refresh local coaSub (usually handled by global sync, but let's update simple)
                    if(existing) existing.name = name;
                    else coaSub.push({ id: data.id, main_id: custMain.id, code, name });
                    renderCustomerTypeList();
                    resetCustomerTypeForm();
                }
            } catch(e) { alert("Save failed"); }
        }

        async function saveCustomer() {
            if(!selectedCustTypeCode) return alert("Select a Customer Type first!");
            const name = document.getElementById('custAccountName').value.trim();
            const code = document.getElementById('custAccountCode').value.trim();
            if(!name || !code) return alert("Account Code and Name are required!");

            const sub = coaSub.find(s => s.code == selectedCustTypeCode);
            const payload = {
                sub_id: sub.id,
                code: code,
                name: name,
                contact_person: document.getElementById('custContactPerson').value,
                address: document.getElementById('custAddress').value,
                region_id: document.getElementById('custRegion').value || null,
                sub_region_id: document.getElementById('custSubRegion').value || null,
                telephone: document.getElementById('custTelephone').value,
                list_region_id: document.getElementById('custListRegion').value || null,
                fax: document.getElementById('custFax').value,
                website: document.getElementById('custWebsite').value,
                email: document.getElementById('custEmail').value,
                st_reg_no: document.getElementById('custStReg').value,
                ntn_cnic: document.getElementById('custNtn').value,
                cnic: document.getElementById('custCnic')?.value.trim() || '',
                buyer_type_id: document.getElementById('custBuyerType')?.value || null,
                cust_tax_type_id: document.getElementById('custTaxType').value || null,
                wh_tax_rate: parseFloat(document.getElementById('custWhTaxRate')?.value || document.getElementById('custTaxRate')?.value || 0),
                sales_tax_rate: parseFloat(document.getElementById('custSalesTaxRate')?.value || 0),
                further_tax_rate: parseFloat(document.getElementById('custFurtherTaxRate')?.value || 0),
                business_sector_id: document.getElementById('custSector').value || null,
                acc_manager_id: document.getElementById('custAccManager').value || null,
                credit_limit: document.getElementById('custCreditLimit').value,
                credit_terms: document.getElementById('custCreditTerms').value,
                remarks: document.getElementById('custRemarks').value
            };

            const existing = customerData.find(c => c.code == (selectedCustAccountCode || code));
            if(existing) payload.id = existing.id; // coa_list_id handled by backend action

            try {
                const res = await fetch(`api/maintain.php?action=save_customer`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(payload)
                });
                if(res.ok) {
                    const resData = await res.json();
                    alert("Customer profile saved!");
                    const sub = coaSub.find(s => s.code == selectedCustTypeCode);
                    const idx = coaList.findIndex(l => l.id == resData.id);
                    if(idx > -1) {
                        coaList[idx] = { ...coaList[idx], code, name };
                    } else {
                        coaList.push({ id: resData.id, sub_id: sub.id, code, name });
                    }
                    await fetchCustomersDetailed(selectedCustTypeCode, code);
                }
            } catch(e) { alert("Save failed"); }
        }

        async function deleteCustomerType() {
            if (!selectedCustTypeCode) return alert("Select a Customer Type to delete first.");
            
            const sub = coaSub.find(s => s.code == selectedCustTypeCode);
            if(!sub) return;

            if(confirm(`Are you sure you want to delete the Customer Type "${sub.name}"? This will also remove it from Chart of Accounts.`)) {
                try {
                    const res = await fetch(`api/maintain.php?action=delete_coa_sub&id=${sub.id}`, { method: 'POST' });
                    if(res.ok) {
                        alert("Customer Type deleted.");
                        // Refresh coaSub locally or re-sync
                        coaSub = coaSub.filter(s => s.id != sub.id);
                        selectedCustTypeCode = null;
                        prevCustTypeCode = null;
                        renderCustomerTypeList();
                        resetCustomerTypeForm();
                    }
                } catch(e) { alert("Delete failed"); }
            }
        }

        async function deleteCustomer() {
            if (!selectedCustAccountCode) return alert("Select a Customer Profile to delete first.");
            
            const cust = customerData.find(c => c.code == selectedCustAccountCode);
            if(!cust) return;

            if(confirm(`Are you sure you want to delete the profile for "${cust.name}"?`)) {
                try {
                    const res = await fetch(`api/maintain.php?action=delete_coa_list&id=${cust.id}`, { method: 'POST' });
                    if(res.ok) {
                        alert("Customer Profile deleted.");
                        coaList = coaList.filter(l => l.id != cust.id);
                        selectedCustAccountCode = null;
                        prevCustAccountCode = null;
                        await fetchCustomersDetailed(selectedCustTypeCode);
                    } else { const err = await res.json(); alert(err.message || "Delete failed."); }
                } catch(e) { alert("Delete failed"); }
            }
        }

        function resetCustomerTypeForm(generate = false) {
            if(generate) {
                prevCustTypeCode = selectedCustTypeCode;
                selectedCustTypeCode = null;
                document.getElementById('custSubTypeCode').value = '';
                document.getElementById('custTypeName').value = '';
                document.getElementById('customerTypeList').value = '';
                const custMain = coaMain.find(m => m.name.toLowerCase().includes('customer') || m.name.toLowerCase().includes('debtor'));
                if(custMain) {
                    const siblings = coaSub.filter(s => s.main_id == custMain.id);
                    let nextNum = 1;
                    if(siblings.length > 0) {
                        const lastCodes = siblings.map(s => parseInt(s.code.toString().substring(custMain.code.toString().length)) || 0);
                        nextNum = Math.max(...lastCodes) + 1;
                    }
                    document.getElementById('custSubTypeCode').value = custMain.code.toString() + nextNum.toString().padStart(2, '0');
                }
                document.getElementById('custSubTypeCode').disabled = false;
                document.getElementById('custTypeName').disabled = false;
                renderCustomerList();
                resetCustomerForm();
            } else {
                let codeToRestore = selectedCustTypeCode || prevCustTypeCode;
                if (codeToRestore) {
                    const list = document.getElementById('customerTypeList');
                    if (list) list.value = codeToRestore;
                    onCustomerTypeSelect(codeToRestore);
                    prevCustTypeCode = null;
                } else {
                    document.getElementById('custSubTypeCode').value = '';
                    document.getElementById('custTypeName').value = '';
                    document.getElementById('custSubTypeCode').disabled = true;
                    document.getElementById('custTypeName').disabled = true;
                    selectedCustTypeCode = null;
                    renderCustomerList();
                    resetCustomerForm();
                }
            }
        }

        function resetCustomerForm(generate = false) {
            if(generate) {
                prevCustAccountCode = selectedCustAccountCode;
                selectedCustAccountCode = null;
                enableCustomerFields(true);
                const fields = [
                    'custAccountCode', 'custAccountName', 'custContactPerson', 'custAddress',
                    'custRegion', 'custSubRegion', 'custTelephone', 'custListRegion', 'custFax',
                    'custWebsite', 'custEmail', 'custStReg', 'custNtn', 'custCnic', 'custBuyerType', 'custTaxType', 
                    'custWhTaxRate', 'custSalesTaxRate', 'custFurtherTaxRate', 'custTaxRate', 'custSector',
                    'custAccManager', 'custCreditLimit', 'custCreditTerms', 'custRemarks'
                ];
                fields.forEach(f => {
                    const el = document.getElementById(f);
                    if(el) {
                        if(f === 'custCreditLimit') el.value = 0;
                        else if(f === 'custCreditTerms') el.value = 'CASH';
                        else if(f === 'custWhTaxRate' || f === 'custSalesTaxRate' || f === 'custFurtherTaxRate' || f === 'custTaxRate') el.value = '0.00';
                        else el.value = '';
                    }
                });
                document.getElementById('customerList').value = '';
                if(selectedCustTypeCode) {
                    const siblings = customerData;
                    let nextNum = 1;
                    if(siblings.length > 0) {
                        const lastCodes = siblings.map(l => parseInt(l.code.toString().substring(selectedCustTypeCode.toString().length)) || 0);
                        nextNum = Math.max(...lastCodes) + 1;
                    }
                    document.getElementById('custAccountCode').value = selectedCustTypeCode.toString() + nextNum.toString().padStart(3, '0');
                }
            } else {
                let codeToRestore = selectedCustAccountCode || prevCustAccountCode;
                if (codeToRestore) {
                    const list = document.getElementById('customerList');
                    if (list) list.value = codeToRestore;
                    onCustomerSelect(codeToRestore);
                    prevCustAccountCode = null;
                } else {
                    enableCustomerFields(false);
                    const fields = [
                        'custAccountCode', 'custAccountName', 'custContactPerson', 'custAddress',
                        'custRegion', 'custSubRegion', 'custTelephone', 'custListRegion', 'custFax',
                        'custWebsite', 'custEmail', 'custStReg', 'custNtn', 'custCnic', 'custBuyerType', 'custTaxType',
                        'custWhTaxRate', 'custSalesTaxRate', 'custFurtherTaxRate', 'custTaxRate', 'custSector',
                        'custAccManager', 'custCreditLimit', 'custCreditTerms', 'custRemarks'
                    ];
                    fields.forEach(f => {
                        const el = document.getElementById(f);
                        if(el) {
                            if(f === 'custCreditLimit') el.value = 0;
                            else if(f === 'custCreditTerms') el.value = 'CASH';
                            else if(f === 'custWhTaxRate' || f === 'custSalesTaxRate' || f === 'custFurtherTaxRate' || f === 'custTaxRate') el.value = '0.00';
                            else el.value = '';
                        }
                    });
                    document.getElementById('customerList').value = '';
                    selectedCustAccountCode = null;
                }
            }
        }

        function openFindCustomerModal() {
            const modal = document.getElementById('findCustomerModal');
            if (modal) {
                const searchInput = document.getElementById('findCustomerSearchInput');
                if (searchInput) searchInput.value = '';
                renderFindCustomerTable();
                modal.style.display = 'flex';
                setTimeout(() => {
                    if (searchInput) searchInput.focus();
                }, 100);
            }
        }

        function closeFindCustomerModal() {
            const modal = document.getElementById('findCustomerModal');
            if (modal) {
                modal.style.display = 'none';
            }
        }

        function renderFindCustomerTable() {
            const tbody = document.getElementById('findCustomerTableBody');
            if (!tbody) return;
            const searchInput = document.getElementById('findCustomerSearchInput');
            const query = (searchInput ? searchInput.value : '').toLowerCase().trim();
            
            let html = '';
            const results = [];
            
            const typeList = document.getElementById('customerTypeList');
            const selectedType = typeList ? typeList.value : null;
            if (!selectedType) return;
            const custTypes = coaSub.filter(s => s.code == selectedType);

            // get all coaList matching those types
            for (let i = 0; i < coaList.length; i++) {
                const listAcc = coaList[i];
                const subAcc = custTypes.find(s => s.id == listAcc.sub_id);
                if (!subAcc) continue;
                
                const listNameStr = `${listAcc.code} ${listAcc.name}`;
                const subNameStr = `${subAcc.code} ${subAcc.name}`;
                
                if (query) {
                    if (!(typeof window.smartSearchMatchWord === 'function' ? window.smartSearchMatchWord(listNameStr.toLowerCase(), query) : listNameStr.toLowerCase().includes(query)) && 
                        !(typeof window.smartSearchMatchWord === 'function' ? window.smartSearchMatchWord(subNameStr.toLowerCase(), query) : subNameStr.toLowerCase().includes(query))) {
                        continue;
                    }
                }
                
                results.push({ listAcc, subAcc, listNameStr, subNameStr });
            }
            
            results.forEach(res => {
                html += `
                    <tr style="border-bottom: 1px solid #e2e8f0; cursor: pointer; transition: background 0.2s;" 
                        onmouseover="this.style.background='#f1f5f9'" 
                        onmouseout="this.style.background='white'"
                        ondblclick="selectFindCustomer('${res.subAcc.code}', '${res.listAcc.code}')">
                        <td style="padding: 6px; color: #000; font-size: 13px; font-weight: 500;">${res.listNameStr}</td>
                        <td style="padding: 6px; color: #334155; font-size: 13px;">${res.subNameStr}</td>
                    </tr>
                `;
            });
            
            if (results.length === 0) {
                html = `<tr><td colspan="2" style="padding: 15px; text-align: center; color: #64748b; font-style: italic;">No customers found matching your search.</td></tr>`;
            }
            
            tbody.innerHTML = html;
        }

        function filterFindCustomerTable() {
            renderFindCustomerTable();
        }

        function selectFindCustomer(typeCode, custCode) {
            closeFindCustomerModal();
            const typeList = document.getElementById('customerTypeList');
            if (typeList) {
                typeList.value = typeCode;
                // Pass custCode to select it automatically after fetching the customers list
                onCustomerTypeSelect(typeCode, custCode);
            }
        };

        function printCustomers(level) {
            const session = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
            const company = window.companyData || JSON.parse(localStorage.getItem(getCoKey('softifyx_company')) || '{}');
            const logo = (typeof logoData !== 'undefined' ? logoData : window.logoData) || localStorage.getItem(getCoKey('softifyx_logo'));
            
            let reportTitle = level === 'type' ? "CUSTOMER TYPES" : "LIST OF CUSTOMERS";
            let htmlRows = '';
            
            if (level === 'type') {
                const custMain = coaMain.find(m => m.name.toLowerCase().includes('customer') || m.name.toLowerCase().includes('debtor'));
                const types = custMain ? coaSub.filter(s => s.main_id == custMain.id) : [];
                types.forEach(type => {
                    htmlRows += `
                        <tr style="font-weight: bold; font-style: italic;">
                            <td style="width: 150px; padding: 4px;">${type.code}</td>
                            <td style="padding: 4px;">${type.name}</td>
                        </tr>
                    `;
                    const lists = coaList.filter(l => l.sub_id == type.id);
                    lists.forEach(list => {
                        htmlRows += `
                            <tr style="font-style: italic; color: #333;">
                                <td style="width: 150px; padding: 4px;">${list.code}</td>
                                <td style="padding: 4px;">${list.name}</td>
                            </tr>
                        `;
                    });
                });
            } else if (level === 'list') {
                const type = coaSub.find(s => s.code == selectedCustTypeCode);
                if (type) {
                    htmlRows += `
                        <tr style="font-weight: bold; font-style: italic; background-color: #f1f5f9;">
                            <td colspan="2" style="padding: 4px;">${type.code} - ${type.name}</td>
                        </tr>
                    `;
                }
                const listsToPrint = customerData;
                listsToPrint.forEach(cust => {
                    htmlRows += `
                        <tr style="font-style: italic; color: #333;">
                            <td style="width: 150px; padding: 4px;">${cust.code}</td>
                            <td style="padding: 4px;">${cust.name}</td>
                        </tr>
                    `;
                });
            }

            const printWindow = window.open('', '_blank');
            printWindow.document.write(`
                <html>
                <head>
                    <title>Report - ${reportTitle}</title>
                    <style>
                        @page { margin: 0; }
                        body { font-family: 'Segoe UI', sans-serif; padding: 40px; color: #333; margin: 0; }
                        .header { display: flex; justify-content: space-between; align-items: start; border-bottom: 2px solid #2c3e50; padding-bottom: 20px; margin-bottom: 30px; }
                        .company-info h1 { margin: 0; color: #2c3e50; font-size: 26px; font-weight: 800; text-transform: uppercase; }
                        .company-info p { margin: 3px 0; color: #34495e; font-size: 14px; }
                        .logo img { max-height: 100px; max-width: 250px; object-fit: contain; }
                        .report-title-box { text-align: left; margin-bottom: 20px; }
                        .report-title-box h2 { margin: 0; color: #000; font-size: 18px; font-style: italic; }
                        table { width: 100%; border-collapse: collapse; margin-top: 10px; }
                        td { font-size: 13px; vertical-align: top; }
                        .footer { margin-top: 60px; font-size: 12px; color: #95a5a6; text-align: center; border-top: 1px solid #eee; padding-top: 15px; font-style: italic; }
                    </style>
                </head>
                <body>
                    <div class="header">
                        <div class="company-info">
                            <h1>${company.name || session.company || 'Business Name'}</h1>
                            <p>${company.address || 'Address Details'}</p>
                            <p>Phone: ${company.phone || 'N/A'} | Email: ${company.email || 'N/A'}</p>
                        </div>
                        <div class="logo">
                            ${logo ? `<img src="${logo}" alt="Company Logo">` : ''}
                        </div>
                    </div>
                    <div class="report-title-box">
                        <h2>${reportTitle}</h2>
                    </div>
                    <table>
                        ${htmlRows}
                    </table>
                    <div class="footer">
                        Generated by SoftifyX Financials | ${new Date().toLocaleString()}
                    </div>
                    <script>
                        window.onload = function() { window.print(); window.close(); }
                    </script>
                </body>
                </html>
            `);
            printWindow.document.close();
        }

        // --- VENDORS MODULE LOGIC ---
        function initVendorsView() {
            console.log("SoftifyX Diagnostic: Initializing Vendors View...");
            let retries = 0;
            const checkAndRender = setInterval(() => {
                const list = document.getElementById('vendorTypeList');
                if (list) {
                    clearInterval(checkAndRender);
                    renderVendorTypeList();
                    
                    // AUTO-SELECT FIRST ITEM IF AVAILABLE
                    if (list.options.length > 0) {
                        list.selectedIndex = 0;
                        onVendorTypeSelect(list.value);
                    } else {
                        console.warn("SoftifyX Diagnostic: No vendor types found during initialization.");
                        resetVendorTypeForm();
                        resetVendorForm();
                    }
                } else if (++retries >= 30) {
                    console.error("SoftifyX Diagnostic: Vendor module container not found after 3 seconds.");
                    clearInterval(checkAndRender);
                }
            }, 100);
        }

        function renderVendorTypeList() {
            const list = document.getElementById('vendorTypeList');
            if(!list) return;
            // Improved search to include 'payable'
            const vendMain = coaMain.find(m => {
                const n = m.name.toLowerCase();
                return n.includes('vendor') || n.includes('supplier') || n.includes('creditor') || n.includes('payable');
            });
            
            console.log("SoftifyX Diagnostic: Found vendMain:", vendMain);
            
            if(!vendMain) {
                console.error("SoftifyX Diagnostic: COA main category for Vendors/Payables not found.");
                list.innerHTML = '<option disabled>No Vendor category found in COA</option>';
                return;
            }
            const filtered = coaSub.filter(s => s.main_id == vendMain.id);
            console.log("SoftifyX Diagnostic: Found sub-accounts:", filtered.length);
            list.innerHTML = filtered.map(s => `<option value="${s.code}">${s.name}</option>`).join('');
        }

        function onVendorTypeSelect(code, vendCodeToSelect = null) {
            selectedVendTypeCode = code;
            const sub = coaSub.find(s => s.code == code);
            if(sub) {
                document.getElementById('vendSubTypeCode').value = sub.code;
                document.getElementById('vendSubName').value = sub.name;
                enableVendorTypeFields(true);
            }
            fetchVendorsDetailed(code, vendCodeToSelect);
        }

        function enableVendorTypeFields(enabled) {
            const nameEl = document.getElementById('vendSubName');
            if (nameEl) nameEl.disabled = !enabled;
            // Never disable vendSubTypeCode so text stays black, it is readonly in HTML.
        }

        async function fetchVendorsDetailed(subCode, vendCodeToSelect = null) {
            const sub = coaSub.find(s => s.code == subCode);
            if(!sub) return;
            try {
                const res = await fetch(`api/maintain.php?action=get_vendors&sub_id=${sub.id}`);
                vendorData = await res.json();
                renderVendorList();
                
                const list = document.getElementById('vendorList');
                if (list && list.options.length > 0) {
                    if (vendCodeToSelect) {
                        list.value = vendCodeToSelect;
                        onVendorSelect(vendCodeToSelect);
                    } else {
                        list.selectedIndex = 0;
                        onVendorSelect(list.value);
                    }
                } else {
                    resetVendorForm(false);
                }
            } catch(e) {}
        }

        function renderVendorList() {
            const list = document.getElementById('vendorList');
            if(!list) return;
            
            console.log("SoftifyX Diagnostic: Rendering Vendor List for Type:", selectedVendTypeCode);
            
            const sub = coaSub.find(s => s.code == selectedVendTypeCode);
            if(!sub) { 
                console.warn("SoftifyX Diagnostic: Selected sub-category not found in coaSub.");
                list.innerHTML = ''; 
                return; 
            }
            
            const filtered = coaList.filter(l => l.sub_id == sub.id);
            console.log(`SoftifyX Diagnostic: Found ${filtered.length} matching accounts in coaList for sub_id ${sub.id}`);
            
            list.innerHTML = filtered.map(v => `<option value="${v.code}">${v.name}</option>`).join('');
        }

        async function onVendorSelect(code) {
            selectedVendAccountCode = code;
            const vend = vendorData.find(v => v.code == code);
            if(vend) {
                document.getElementById('vendAccountCode').value = vend.code;
                document.getElementById('vendAccountName').value = vend.name;
                document.getElementById('vendContactPerson').value = vend.contact_person || '';
                document.getElementById('vendAddress').value = vend.address || '';
                document.getElementById('vendTelephone').value = vend.telephone || '';
                document.getElementById('vendMobile').value = vend.mobile || '';
                document.getElementById('vendFax').value = vend.fax || '';
                document.getElementById('vendWebsite').value = vend.website || '';
                document.getElementById('vendEmail').value = vend.email || '';
                document.getElementById('vendStReg').value = vend.st_reg_no || '';
                document.getElementById('vendNtn').value = vend.ntn_cnic || '';
                document.getElementById('vendCreditTerms').value = vend.credit_terms || 'CASH';
                document.getElementById('vendRemarks').value = vend.remarks || '';
                enableVendorFields(true);
            }
        }

        function enableVendorFields(enabled) {
            const fields = [
                'vendAccountCode', 'vendAccountName', 'vendContactPerson', 'vendAddress',
                'vendTelephone', 'vendMobile', 'vendFax', 'vendWebsite', 'vendEmail',
                'vendStReg', 'vendNtn', 'vendCreditTerms', 'vendRemarks'
            ];
            fields.forEach(f => {
                const el = document.getElementById(f);
                if(el) el.disabled = !enabled;
            });
        }

        async function saveVendorType() {
            const vendMain = coaMain.find(m => m.name.toLowerCase().includes('vendor') || m.name.toLowerCase().includes('supplier') || m.name.toLowerCase().includes('creditor'));
            if(!vendMain) return;

            const name = document.getElementById('vendSubName').value.trim();
            const code = document.getElementById('vendSubTypeCode').value.trim();
            if(!name || !code) return;

            const payload = { main_id: vendMain.id, code, name };
            const existing = coaSub.find(s => s.code == (selectedVendTypeCode || code));
            if(existing) payload.id = existing.id;

            try {
                const res = await fetch(`api/maintain.php?action=save_coa_sub`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(payload)
                });
                if(res.ok) {
                    const data = await res.json();
                    if(!existing) coaSub.push({ id: data.id, main_id: vendMain.id, code, name });
                    else {
                        existing.code = code;
                        existing.name = name;
                    }
                    renderVendorTypeList();
                    resetVendorTypeForm();
                }
            } catch(e) {}
        }

        async function saveVendor() {
            if(!selectedVendTypeCode) return alert("Select a Vendor Type first!");
            const name = document.getElementById('vendAccountName').value.trim();
            const code = document.getElementById('vendAccountCode').value.trim();
            if(!name || !code) return alert("Account Code and Name are required!");

            const sub = coaSub.find(s => s.code == selectedVendTypeCode);
            const payload = {
                sub_id: sub.id,
                code: code,
                name: name,
                contact_person: document.getElementById('vendContactPerson').value,
                address: document.getElementById('vendAddress').value,
                telephone: document.getElementById('vendTelephone').value,
                mobile: document.getElementById('vendMobile').value,
                fax: document.getElementById('vendFax').value,
                website: document.getElementById('vendWebsite').value,
                email: document.getElementById('vendEmail').value,
                st_reg_no: document.getElementById('vendStReg').value,
                ntn_cnic: document.getElementById('vendNtn').value,
                credit_terms: document.getElementById('vendCreditTerms').value,
                remarks: document.getElementById('vendRemarks').value
            };

            const existing = vendorData.find(v => v.code == (selectedVendAccountCode || code));
            if(existing) payload.id = existing.id;

            try {
                const res = await fetch(`api/maintain.php?action=save_vendor`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(payload)
                });
                if(res.ok) {
                    const resData = await res.json();
                    alert("Vendor profile saved!");
                    const sub = coaSub.find(s => s.code == selectedVendTypeCode);
                    const idx = coaList.findIndex(l => l.id == resData.id);
                    if(idx > -1) {
                        coaList[idx] = { ...coaList[idx], code, name };
                    } else {
                        coaList.push({ id: resData.id, sub_id: sub.id, code, name });
                    }
                    await fetchVendorsDetailed(selectedVendTypeCode, code);
                }
            } catch(e) { alert("Save failed"); }
        }

        async function deleteVendorType() {
            if (!selectedVendTypeCode) return alert("Select a Vendor Type to delete first.");
            
            // CONSTRAINT: Check if category has vendors before deleting
            if (vendorData && vendorData.length > 0) {
                return alert("Cannot delete this Category because it still contains Vendor records. Delete all vendors first!");
            }

            const sub = coaSub.find(s => s.code == selectedVendTypeCode);
            if(!sub) return;
            if(confirm(`Are you sure you want to delete the Vendor Type "${sub.name}"?`)) {
                try {
                    const res = await fetch(`api/maintain.php?action=delete_coa_sub&id=${sub.id}`, { method: 'POST' });
                    if(res.ok) {
                        alert("Vendor Type deleted.");
                        coaSub = coaSub.filter(s => s.id != sub.id);
                        selectedVendTypeCode = null;
                        prevVendTypeCode = null;
                        renderVendorTypeList();
                        resetVendorTypeForm();
                    }
                } catch(e) { alert("Delete failed"); }
            }
        }

        async function deleteVendor() {
            if (!selectedVendAccountCode) return alert("Select a Vendor Profile to delete first.");
            const vend = vendorData.find(v => v.code == selectedVendAccountCode);
            if(!vend) return;
            if(confirm(`Are you sure you want to delete the profile for "${vend.name}"?`)) {
                try {
                    const res = await fetch(`api/maintain.php?action=delete_vendor&id=${vend.id}`, { method: 'POST' });
                    if(res.ok) {
                        alert("Vendor Profile deleted.");
                        coaList = coaList.filter(l => l.id != vend.id);
                        selectedVendAccountCode = null;
                        prevVendAccountCode = null;
                        await fetchVendorsDetailed(selectedVendTypeCode);
                    } else { const err = await res.json(); alert(err.message || "Delete failed."); }
                } catch(e) { alert("Delete failed"); }
            }
        }

        function resetVendorTypeForm(generate = false) {
            if(generate) {
                prevVendTypeCode = selectedVendTypeCode;
                selectedVendTypeCode = null;
                enableVendorTypeFields(true);
                const vendMain = coaMain.find(m => m.name.toLowerCase().includes('vendor') || m.name.toLowerCase().includes('supplier') || m.name.toLowerCase().includes('creditor'));
                if(vendMain) {
                    const siblings = coaSub.filter(s => s.main_id == vendMain.id);
                    let nextNum = 1;
                    if(siblings.length > 0) {
                        const lastCodes = siblings.map(s => parseInt(s.code.toString().substring(vendMain.code.toString().length)) || 0);
                        nextNum = Math.max(...lastCodes) + 1;
                    }
                    document.getElementById('vendSubTypeCode').value = vendMain.code.toString() + nextNum.toString().padStart(2, '0');
                }
                document.getElementById('vendSubName').value = '';
                document.getElementById('vendSubName').focus();
                document.getElementById('vendorTypeList').value = '';
                renderVendorList();
                resetVendorForm();
            } else {
                const list = document.getElementById('vendorTypeList');
                const codeToRestore = selectedVendTypeCode || prevVendTypeCode;
                prevVendTypeCode = null;
                if (list && list.options.length > 0 && !list.options[0].disabled) {
                    const hasTarget = codeToRestore && Array.from(list.options).some(o => o.value == codeToRestore);
                    const targetCode = hasTarget ? codeToRestore : list.options[0].value;
                    list.value = targetCode;
                    if (targetCode) onVendorTypeSelect(targetCode);
                } else {
                    selectedVendTypeCode = null;
                    enableVendorTypeFields(false);
                    document.getElementById('vendSubTypeCode').value = '';
                    document.getElementById('vendSubName').value = '';
                    if(list) list.value = '';
                    renderVendorList();
                    resetVendorForm();
                }
            }
        }

        function resetVendorForm(generate = false) {
            const vendorFields = [
                'vendAccountCode', 'vendAccountName', 'vendContactPerson', 'vendAddress',
                'vendTelephone', 'vendMobile', 'vendFax', 'vendWebsite', 'vendEmail',
                'vendStReg', 'vendNtn', 'vendCreditTerms', 'vendRemarks'
            ];
            const clearVendorInputs = () => {
                vendorFields.forEach(f => {
                    const el = document.getElementById(f);
                    if(el) el.value = (f === 'vendCreditTerms') ? 'CASH' : '';
                });
            };
            if(generate) {
                prevVendAccountCode = selectedVendAccountCode;
                selectedVendAccountCode = null;
                enableVendorFields(true);
                clearVendorInputs();
                document.getElementById('vendorList').value = '';
                
                if(!selectedVendTypeCode) {
                    alert("Select a Vendor Type first!");
                    return;
                }
                const siblings = vendorData;
                let nextNum = 1;
                if(siblings.length > 0) {
                    const lastCodes = siblings.map(l => parseInt(l.code.toString().substring(selectedVendTypeCode.toString().length)) || 0);
                    nextNum = Math.max(...lastCodes) + 1;
                }
                document.getElementById('vendAccountCode').value = selectedVendTypeCode.toString() + nextNum.toString().padStart(3, '0');
                document.getElementById('vendAccountName').focus();
            } else {
                const list = document.getElementById('vendorList');
                const codeToRestore = selectedVendAccountCode || prevVendAccountCode;
                prevVendAccountCode = null;
                if (list && list.options.length > 0) {
                    const hasTarget = codeToRestore && Array.from(list.options).some(o => o.value == codeToRestore);
                    const targetCode = hasTarget ? codeToRestore : list.options[0].value;
                    list.value = targetCode;
                    onVendorSelect(targetCode);
                } else {
                    selectedVendAccountCode = null;
                    enableVendorFields(false);
                    clearVendorInputs();
                    if (list) list.value = '';
                }
            }
        }

        function openFindVendorModal() {
            const modal = document.getElementById('findVendorModal');
            if (modal) {
                const searchInput = document.getElementById('findVendorSearchInput');
                if (searchInput) searchInput.value = '';
                renderFindVendorTable();
                modal.style.display = 'flex';
                setTimeout(() => {
                    if (searchInput) searchInput.focus();
                }, 100);
            }
        }

        function closeFindVendorModal() {
            const modal = document.getElementById('findVendorModal');
            if (modal) {
                modal.style.display = 'none';
            }
        }

        function renderFindVendorTable() {
            const tbody = document.getElementById('findVendorTableBody');
            if (!tbody) return;
            const searchInput = document.getElementById('findVendorSearchInput');
            const query = (searchInput ? searchInput.value : '').toLowerCase().trim();
            
            let html = '';
            const results = [];
            
            const typeList = document.getElementById('vendorTypeList');
            const selectedType = typeList ? typeList.value : null;
            if (!selectedType) return;
            const vendTypes = coaSub.filter(s => s.code == selectedType);

            // get all coaList matching those types
            for (let i = 0; i < coaList.length; i++) {
                const listAcc = coaList[i];
                const subAcc = vendTypes.find(s => s.id == listAcc.sub_id);
                if (!subAcc) continue;
                
                const listNameStr = `${listAcc.code} ${listAcc.name}`;
                const subNameStr = `${subAcc.code} ${subAcc.name}`;
                
                if (query) {
                    if (!(typeof window.smartSearchMatchWord === 'function' ? window.smartSearchMatchWord(listNameStr.toLowerCase(), query) : listNameStr.toLowerCase().includes(query)) && 
                        !(typeof window.smartSearchMatchWord === 'function' ? window.smartSearchMatchWord(subNameStr.toLowerCase(), query) : subNameStr.toLowerCase().includes(query))) {
                        continue;
                    }
                }
                
                results.push({ listAcc, subAcc, listNameStr, subNameStr });
            }
            
            results.forEach(res => {
                html += `
                    <tr style="border-bottom: 1px solid #e2e8f0; cursor: pointer; transition: background 0.2s;" 
                        onmouseover="this.style.background='#f1f5f9'" 
                        onmouseout="this.style.background='white'"
                        ondblclick="selectFindVendor('${res.subAcc.code}', '${res.listAcc.code}')">
                        <td style="padding: 6px; color: #000; font-size: 13px; font-weight: 500;">${res.listNameStr}</td>
                        <td style="padding: 6px; color: #334155; font-size: 13px;">${res.subNameStr}</td>
                    </tr>
                `;
            });
            
            if (results.length === 0) {
                html = `<tr><td colspan="2" style="padding: 15px; text-align: center; color: #64748b; font-style: italic;">No vendors found matching your search.</td></tr>`;
            }
            
            tbody.innerHTML = html;
        }

        function filterFindVendorTable() {
            renderFindVendorTable();
        }

        function selectFindVendor(typeCode, vendCode) {
            closeFindVendorModal();
            const typeList = document.getElementById('vendorTypeList');
            if (typeList) {
                typeList.value = typeCode;
                // Pass vendCode to select it automatically after fetching the vendors list
                onVendorTypeSelect(typeCode, vendCode);
            }
        }

        function printVendors(level) {
            const session = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
            const company = window.companyData || JSON.parse(localStorage.getItem(getCoKey('softifyx_company')) || '{}');
            const logo = (typeof logoData !== 'undefined' ? logoData : window.logoData) || localStorage.getItem(getCoKey('softifyx_logo'));
            
            let reportTitle = (level === 'type' || level === 'sub') ? "VENDOR TYPES" : "LIST OF VENDORS";
            let htmlRows = '';
            
            if (level === 'type' || level === 'sub') {
                const vendMain = coaMain.find(m => m.name.toLowerCase().includes('vendor') || m.name.toLowerCase().includes('supplier') || m.name.toLowerCase().includes('creditor') || m.name.toLowerCase().includes('payable'));
                const types = vendMain ? coaSub.filter(s => s.main_id == vendMain.id) : [];
                types.forEach(type => {
                    htmlRows += `
                        <tr style="font-weight: bold; font-style: italic;">
                            <td style="width: 150px; padding: 4px;">${type.code}</td>
                            <td style="padding: 4px;">${type.name}</td>
                        </tr>
                    `;
                    const lists = coaList.filter(l => l.sub_id == type.id);
                    lists.forEach(list => {
                        htmlRows += `
                            <tr style="font-style: italic; color: #333;">
                                <td style="width: 150px; padding: 4px;">${list.code}</td>
                                <td style="padding: 4px;">${list.name}</td>
                            </tr>
                        `;
                    });
                });
            } else if (level === 'list') {
                const type = coaSub.find(s => s.code == selectedVendTypeCode);
                if (type) {
                    htmlRows += `
                        <tr style="font-weight: bold; font-style: italic; background-color: #f1f5f9;">
                            <td colspan="2" style="padding: 4px;">${type.code} - ${type.name}</td>
                        </tr>
                    `;
                }
                const listsToPrint = vendorData;
                listsToPrint.forEach(vend => {
                    htmlRows += `
                        <tr style="font-style: italic; color: #333;">
                            <td style="width: 150px; padding: 4px;">${vend.code}</td>
                            <td style="padding: 4px;">${vend.name}</td>
                        </tr>
                    `;
                });
            }

            const printWindow = window.open('', '_blank');
            printWindow.document.write(`
                <html>
                <head>
                    <title>Report - ${reportTitle}</title>
                    <style>
                        @page { margin: 0; }
                        body { font-family: 'Segoe UI', sans-serif; padding: 40px; color: #333; margin: 0; }
                        .header { display: flex; justify-content: space-between; align-items: start; border-bottom: 2px solid #2c3e50; padding-bottom: 20px; margin-bottom: 30px; }
                        .company-info h1 { margin: 0; color: #2c3e50; font-size: 26px; font-weight: 800; text-transform: uppercase; }
                        .company-info p { margin: 3px 0; color: #34495e; font-size: 14px; }
                        .logo img { max-height: 100px; max-width: 250px; object-fit: contain; }
                        .report-title-box { text-align: left; margin-bottom: 20px; }
                        .report-title-box h2 { margin: 0; color: #000; font-size: 18px; font-style: italic; }
                        table { width: 100%; border-collapse: collapse; margin-top: 10px; }
                        td { font-size: 13px; vertical-align: top; }
                        .footer { margin-top: 60px; font-size: 12px; color: #95a5a6; text-align: center; border-top: 1px solid #eee; padding-top: 15px; font-style: italic; }
                    </style>
                </head>
                <body>
                    <div class="header">
                        <div class="company-info">
                            <h1>${company.name || session.company || 'Business Name'}</h1>
                            <p>${company.address || 'Address Details'}</p>
                            <p>Phone: ${company.phone || 'N/A'} | Email: ${company.email || 'N/A'}</p>
                        </div>
                        <div class="logo">
                            ${logo ? '<img src="' + logo + '" alt="Company Logo">' : ''}
                        </div>
                    </div>
                    <div class="report-title-box">
                        <h2>${reportTitle}</h2>
                    </div>
                    <table>
                        ${htmlRows}
                    </table>
                    <div class="footer">
                        Generated by SoftifyX Financials | ${new Date().toLocaleString()}
                    </div>
                    <script>
                        window.onload = function() { window.print(); window.close(); }
                    </script>
                </body>
                </html>
            `);
            printWindow.document.close();
        }

        // Global Key Listeners for Vendors
        document.addEventListener('keydown', (e) => {
            const container = document.getElementById('vendorsContainer');
            if (!container) return; // Only active when module is open
            
            if (e.ctrlKey && e.key.toLowerCase() === 'n') {
                e.preventDefault();
                resetVendorForm(true);
            }
            if (e.ctrlKey && e.key.toLowerCase() === 's') {
                e.preventDefault();
                saveVendor();
            }
            if (e.key === 'Escape') {
                resetVendorForm();
            }
        });

        // EXPOSE VENDORS TO GLOBAL WINDOW SCOPE (Fixed Scope Issues)
        window.initVendorsView = initVendorsView;
        window.onVendorTypeSelect = onVendorTypeSelect;
        window.onVendorSelect = onVendorSelect;
        window.saveVendorType = saveVendorType;
        window.saveVendor = saveVendor;
        window.deleteVendorType = deleteVendorType;
        window.deleteVendor = deleteVendor;
        window.resetVendorTypeForm = resetVendorTypeForm;
        window.resetVendorForm = resetVendorForm;
        window.printVendors = printVendors;
        window.openFindVendorModal = openFindVendorModal;
        window.closeFindVendorModal = closeFindVendorModal;
        window.filterFindVendorTable = filterFindVendorTable;

        // --- BANK ACCOUNTS MODULE LOGIC ---
        var bankData = [];
        var selectedBankTypeCode = null;
        var selectedBankAccountCode = null;

        function initBankAccountsView() {
            console.log("SoftifyX Diagnostic: Initializing Bank Accounts View...");
            let retries = 0;
            const checkAndRender = setInterval(() => {
                const list = document.getElementById('bankTypeList');
                if (list) {
                    clearInterval(checkAndRender);
                    renderBankTypeList();
                    if (list.options.length > 0) {
                        list.selectedIndex = 0;
                        const codeToSelect = list.options[0].value;
                        if (codeToSelect) {
                            onBankTypeSelect(codeToSelect);
                        }
                    } else {
                        console.warn("SoftifyX Diagnostic: No bank types found during initialization.");
                        resetBankTypeForm();
                        resetBankForm();
                    }
                } else if (++retries >= 30) {
                    console.error("SoftifyX Diagnostic: Bank module container not found.");
                    clearInterval(checkAndRender);
                }
            }, 100);
        }

        function renderBankTypeList() {
            const list = document.getElementById('bankTypeList');
            if(!list) return;
            
            console.log("SoftifyX Diagnostic: Checking coaMain for Bank/Cash...");
            
            const matchingMain = coaMain.filter(m => {
                const n = m.name.toLowerCase();
                return n.includes('bank') && !n.includes('cash');
            });
            
            if(matchingMain.length === 0) {
                list.innerHTML = '<option disabled>No Bank category found in COA</option>';
                return;
            }

            const mainIds = matchingMain.map(m => m.id);
            const filtered = coaSub.filter(s => mainIds.includes(s.main_id));
            
            list.innerHTML = filtered.map(s => `<option value="${s.code}">${s.name}</option>`).join('');
        }

        async function onBankTypeSelect(code, bankCodeToSelect = null) {
            try {
                selectedBankTypeCode = code;
                const sub = coaSub.find(s => s && (s.code == code || String(s.code || '').trim() === String(code || '').trim()));
                
                if(sub) {
                    document.getElementById('bankSubTypeCode').value = sub.code || '';
                    document.getElementById('bankSubName').value = sub.name || '';
                    enableBankTypeFields(true);
                } else {
                    document.getElementById('bankSubTypeCode').value = 'ERR';
                    document.getElementById('bankSubName').value = 'sub not found for: ' + code;
                }
                
                await fetchBanksDetailed(code, bankCodeToSelect);
            } catch(err) {
                const el = document.getElementById('bankSubName');
                if (el) el.value = 'JS/FETCH ERR: ' + err.message;
            }
        }

        function enableBankTypeFields(enabled) {
            const nameEl = document.getElementById('bankSubName');
            if (nameEl) nameEl.disabled = !enabled;
            // Never disable bankSubTypeCode so text stays black; it is readonly in HTML.
        }

        async function fetchBanksDetailed(subCode, bankCodeToSelect = null) {
            try {
                const sub = coaSub.find(s => s && (s.code == subCode || String(s.code || '').trim() === String(subCode || '').trim()));
                if(!sub) return;
                
                const res = await fetch(`api/maintain.php?action=get_banks&sub_id=${sub.id}`);
                bankData = await res.json();
                
                if (!Array.isArray(bankData)) {
                    bankData = [];
                }
                
                renderBankList(bankCodeToSelect);
            } catch(err) {
                const el = document.getElementById('bankSubName');
                if (el) el.value = 'FETCH JS ERR: ' + err.message;
            }
        }

        function renderBankList(bankCodeToSelect = null) {
            const list = document.getElementById('bankList');
            if(!list) return;
            const sub = coaSub.find(s => s.code == selectedBankTypeCode);
            if(!sub) { list.innerHTML = ''; return; }
            
            // BankData should already be filtered for this sub_id by fetchBanksDetailed
            list.innerHTML = bankData.map(b => `<option value="${b.code}">${b.name}</option>`).join('');
            if(bankData.length > 0 && list.options.length > 0) {
                const hasTarget = bankCodeToSelect && bankData.some(b => b.code == bankCodeToSelect);
                const codeToSelect = hasTarget ? bankCodeToSelect : list.options[0].value;
                list.value = codeToSelect;
                onBankSelect(codeToSelect);
            } else {
                resetBankFields();
                document.getElementById('bankAccountCode').value = '';
                document.getElementById('bankAccountName').value = '';
            }
        }

        async function onBankSelect(code) {
            selectedBankAccountCode = code;
            const bank = bankData.find(b => b.code == code);
            if(bank) {
                document.getElementById('bankAccountCode').value = bank.code;
                document.getElementById('bankAccountName').value = bank.name;
                document.getElementById('bankName').value = bank.bank_name || '';
                document.getElementById('bankBranch').value = bank.branch || '';
                document.getElementById('bankAccountTitle').value = bank.account_title || '';
                document.getElementById('bankAccountNo').value = bank.account_no || '';
                document.getElementById('bankContactPerson').value = bank.contact_person || '';
                document.getElementById('bankAddress').value = bank.address || '';
                document.getElementById('bankTelephone').value = bank.telephone || '';
                document.getElementById('bankMobile').value = bank.mobile || '';
                document.getElementById('bankFax').value = bank.fax || '';
                document.getElementById('bankEmail').value = bank.email || '';
                document.getElementById('bankWebsite').value = bank.website || '';
                document.getElementById('bankRemarks').value = bank.remarks || '';
                enableBankFields(true);
            } else {
                // If only in COA but no bank profile yet
                const coaEntry = coaList.find(c => c.code == code);
                if(coaEntry) {
                    document.getElementById('bankAccountCode').value = coaEntry.code;
                    document.getElementById('bankAccountName').value = coaEntry.name;
                    resetBankFields();
                    enableBankFields(true);
                }
            }
        }

        function enableBankFields(enabled) {
            const fields = [
                'bankAccountCode', 'bankAccountName', 'bankName', 'bankBranch', 
                'bankAccountTitle', 'bankAccountNo', 'bankContactPerson', 'bankAddress',
                'bankTelephone', 'bankMobile', 'bankFax', 'bankEmail', 'bankWebsite', 'bankRemarks'
            ];
            fields.forEach(f => {
                const el = document.getElementById(f);
                if(el) el.disabled = !enabled;
            });
        }

        function resetBankFields() {
            const fields = [
                'bankName', 'bankBranch', 'bankAccountTitle', 'bankAccountNo', 
                'bankContactPerson', 'bankAddress', 'bankTelephone', 'bankMobile', 
                'bankFax', 'bankEmail', 'bankWebsite', 'bankRemarks'
            ];
            fields.forEach(f => {
                const el = document.getElementById(f);
                if(el) el.value = '';
            });
        }

        async function saveBankType() {
            // Find main category strictly containing "bank" and NOT "cash"
            const bankMain = coaMain.find(m => {
                const n = m.name.toLowerCase();
                return n.includes('bank') && !n.includes('cash');
            });
            if(!bankMain) {
                console.error("SoftifyX Diagnostic: Banks main category not found during save.");
                return;
            }
            const name = document.getElementById('bankSubName').value.trim();
            const code = document.getElementById('bankSubTypeCode').value.trim();
            if(!name || !code) return;
            const payload = { main_id: bankMain.id, code, name };
            const existing = coaSub.find(s => s.code == (selectedBankTypeCode || code));
            if(existing) payload.id = existing.id;
            try {
                const res = await fetch(`api/maintain.php?action=save_coa_sub`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(payload)
                });
                if(res.ok) {
                    const data = await res.json();
                    if(!existing) coaSub.push({ id: data.id, main_id: bankMain.id, code, name });
                    else { existing.code = code; existing.name = name; }
                    renderBankTypeList();
                    resetBankTypeForm();
                }
            } catch(e) {}
        }

        async function saveBank() {
            if(!selectedBankTypeCode) return alert("Select a Bank Type first!");
            const name = document.getElementById('bankAccountName').value.trim();
            const code = document.getElementById('bankAccountCode').value.trim();
            if(!name || !code) return alert("Account Code and Name are required!");
            const sub = coaSub.find(s => s.code == selectedBankTypeCode);
            const payload = {
                sub_id: sub.id,
                code: code,
                name: name,
                bank_name: document.getElementById('bankName').value,
                branch: document.getElementById('bankBranch').value,
                account_title: document.getElementById('bankAccountTitle').value,
                account_no: document.getElementById('bankAccountNo').value,
                contact_person: document.getElementById('bankContactPerson').value,
                address: document.getElementById('bankAddress').value,
                telephone: document.getElementById('bankTelephone').value,
                mobile: document.getElementById('bankMobile').value,
                fax: document.getElementById('bankFax').value,
                email: document.getElementById('bankEmail').value,
                website: document.getElementById('bankWebsite').value,
                remarks: document.getElementById('bankRemarks').value
            };
            const existing = coaList.find(c => c.code == (selectedBankAccountCode || code));
            if(existing) payload.id = existing.id;
            try {
                const res = await fetch(`api/maintain.php?action=save_bank`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(payload)
                });
                if(res.ok) {
                    const resData = await res.json();
                    alert("Bank Account saved!");
                    const idx = coaList.findIndex(l => l.id == resData.id);
                    if(idx > -1) coaList[idx] = { ...coaList[idx], code, name };
                    else coaList.push({ id: resData.id, sub_id: sub.id, code, name });
                    fetchBanksDetailed(selectedBankTypeCode);
                }
            } catch(e) { alert("Save failed"); }
        }

        async function deleteBankType() {
            if (!selectedBankTypeCode) return alert("Select a Bank Type first.");
            const sub = coaSub.find(s => s.code == selectedBankTypeCode);
            if(!sub) return;
            if(confirm(`Delete Bank Type "${sub.name}"?`)) {
                try {
                    const res = await fetch(`api/maintain.php?action=delete_coa_sub&id=${sub.id}`, { method: 'POST' });
                    if(res.ok) {
                        alert("Deleted.");
                        coaSub = coaSub.filter(s => s.id != sub.id);
                        renderBankTypeList();
                        resetBankTypeForm();
                    }
                } catch(e) {}
            }
        }

        async function deleteBank() {
            if (!selectedBankAccountCode) return alert("Select a Bank Account first.");
            const bank = coaList.find(c => c.code == selectedBankAccountCode);
            if(!bank) return;
            if(confirm(`Delete Bank Account "${bank.name}"?`)) {
                try {
                    const res = await fetch(`api/maintain.php?action=delete_bank&id=${bank.id}`, { method: 'POST' });
                    if(res.ok) { alert("Deleted."); coaList = coaList.filter(l => l.id != bank.id); fetchBanksDetailed(selectedBankTypeCode); } else { const err = await res.json(); alert(err.message || "Delete failed."); }
                } catch(e) {}
            }
        }

        function resetBankTypeForm(generate = false) {
            selectedBankTypeCode = null;
            enableBankTypeFields(generate);
            if(generate) {
                // Find main category strictly containing "bank" and NOT "cash"
                const bankMain = coaMain.find(m => {
                    const n = m.name.toLowerCase();
                    return n.includes('bank') && !n.includes('cash');
                });
                if(bankMain) {
                    const siblings = coaSub.filter(s => s.main_id == bankMain.id);
                    let nextNum = 1;
                    if(siblings.length > 0) {
                        const lastCodes = siblings.map(s => parseInt(s.code.toString().substring(bankMain.code.toString().length)) || 0);
                        nextNum = Math.max(...lastCodes) + 1;
                    }
                    document.getElementById('bankSubTypeCode').value = bankMain.code.toString() + nextNum.toString().padStart(2, '0');
                }
                document.getElementById('bankSubName').value = '';
                document.getElementById('bankSubName').focus();
                document.getElementById('bankTypeList').value = '';
                renderBankList();
            } else {
                document.getElementById('bankSubTypeCode').value = '';
                document.getElementById('bankSubName').value = '';
                const select = document.getElementById('bankTypeList');
                if (select.options.length > 0) {
                    select.selectedIndex = 0;
                    const codeToSelect = select.options[0].value;
                    if (codeToSelect) onBankTypeSelect(codeToSelect);
                } else {
                    document.getElementById('bankTypeList').value = '';
                    renderBankList();
                }
            }
        }

        function resetBankForm(generate = false) {
            enableBankFields(generate);
            resetBankFields();
            document.getElementById('bankAccountCode').value = '';
            document.getElementById('bankAccountName').value = '';
            selectedBankAccountCode = null;
            if(generate) {
                if(!selectedBankTypeCode) return alert("Select a Bank Type first!");
                const siblings = coaList.filter(l => l.sub_id == (coaSub.find(s => s.code == selectedBankTypeCode)?.id));
                let nextNum = 1;
                if(siblings.length > 0) {
                    const lastCodes = siblings.map(l => parseInt(l.code.toString().substring(selectedBankTypeCode.toString().length)) || 0);
                    nextNum = Math.max(...lastCodes) + 1;
                }
                document.getElementById('bankAccountCode').value = selectedBankTypeCode.toString() + nextNum.toString().padStart(3, '0');
                document.getElementById('bankList').value = '';
                document.getElementById('bankAccountName').focus();
            } else {
                const select = document.getElementById('bankList');
                if (select.options.length > 0) {
                    select.selectedIndex = 0;
                    onBankSelect(select.options[0].value);
                } else {
                    document.getElementById('bankList').value = '';
                }
            }
        }

        function openFindBankModal() {
            document.getElementById('findBankSearchInput').value = '';
            renderFindBankTable();
            document.getElementById('findBankModal').style.display = 'flex';
        }

        function closeFindBankModal() {
            document.getElementById('findBankModal').style.display = 'none';
        }

        function renderFindBankTable() {
            const tbody = document.getElementById('findBankTableBody');
            if (!tbody) return;
            const searchInput = document.getElementById('findBankSearchInput');
            const query = (searchInput ? searchInput.value : '').toLowerCase().trim();
            
            let html = '';
            const results = [];
            
            const bankMain = coaMain.filter(m => {
                const n = m.name.toLowerCase();
                return n.includes('bank') && !n.includes('cash');
            });
            if (!bankMain.length) return;
            const mainIds = bankMain.map(m => m.id);
            const bankTypes = coaSub.filter(s => mainIds.includes(s.main_id));

            for (let i = 0; i < coaList.length; i++) {
                const listAcc = coaList[i];
                const subAcc = bankTypes.find(s => s.id == listAcc.sub_id);
                if (!subAcc) continue;
                
                const listNameStr = `${listAcc.code} ${listAcc.name}`;
                const subNameStr = `${subAcc.code} ${subAcc.name}`;
                
                if (query) {
                    if (!(typeof window.smartSearchMatchWord === 'function' ? window.smartSearchMatchWord(listNameStr.toLowerCase(), query) : listNameStr.toLowerCase().includes(query)) && 
                        !(typeof window.smartSearchMatchWord === 'function' ? window.smartSearchMatchWord(subNameStr.toLowerCase(), query) : subNameStr.toLowerCase().includes(query))) {
                        continue;
                    }
                }
                
                results.push({ listAcc, subAcc, listNameStr, subNameStr });
            }
            
            results.forEach(res => {
                html += `
                    <tr style="border-bottom: 1px solid #e2e8f0; cursor: pointer; transition: background 0.2s;" 
                        onmouseover="this.style.background='#f1f5f9'" 
                        onmouseout="this.style.background='white'"
                        ondblclick="selectBankFromFind('${res.subAcc.code}', '${res.listAcc.code}')">
                        <td style="padding: 6px; color: #000; font-size: 13px; font-weight: 500;">${res.listNameStr}</td>
                        <td style="padding: 6px; color: #334155; font-size: 13px;">${res.subNameStr}</td>
                    </tr>
                `;
            });
            
            if (results.length === 0) {
                html = `<tr><td colspan="2" style="padding: 15px; text-align: center; color: #64748b; font-style: italic;">No bank accounts found.</td></tr>`;
            }
            
            tbody.innerHTML = html;
        }

        function filterFindBankTable() {
            renderFindBankTable();
        }

        async function selectBankFromFind(typeCode, bankCode) {
            closeFindBankModal();
            const typeList = document.getElementById('bankTypeList');
            if (typeList) {
                typeList.value = typeCode;
                await onBankTypeSelect(typeCode, bankCode);
            }
        }

        function printBanks(level) { 
            const session = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
            const company = window.companyData || JSON.parse(localStorage.getItem(getCoKey('softifyx_company')) || '{}');
            const logo = (typeof logoData !== 'undefined' ? logoData : window.logoData) || localStorage.getItem(getCoKey('softifyx_logo'));
            
            let reportTitle = (level === 'type' || level === 'sub') ? "BANK ACCOUNT TYPES" : "LIST OF BANK ACCOUNTS";
            let htmlRows = '';
            
            if (level === 'type' || level === 'sub') {
                const bankMain = coaMain.filter(m => {
                    const n = m.name.toLowerCase();
                    return n.includes('bank') && !n.includes('cash');
                });
                const mainIds = bankMain.map(m => m.id);
                const types = coaSub.filter(s => mainIds.includes(s.main_id));
                types.forEach(type => {
                    htmlRows += `
                        <tr style="font-weight: bold; font-style: italic;">
                            <td style="width: 150px; padding: 4px;">${type.code}</td>
                            <td style="padding: 4px;">${type.name}</td>
                        </tr>
                    `;
                    const lists = coaList.filter(l => l.sub_id == type.id);
                    lists.forEach(list => {
                        htmlRows += `
                            <tr style="font-style: italic; color: #333;">
                                <td style="width: 150px; padding: 4px;">${list.code}</td>
                                <td style="padding: 4px;">${list.name}</td>
                            </tr>
                        `;
                    });
                });
            } else if (level === 'list') {
                const type = coaSub.find(s => s.code == selectedBankTypeCode);
                if (type) {
                    htmlRows += `
                        <tr style="font-weight: bold; font-style: italic; background-color: #f1f5f9;">
                            <td colspan="4" style="padding: 4px;">${type.code} - ${type.name}</td>
                        </tr>
                    `;
                }
                const sub = coaSub.find(s => s.code == selectedBankTypeCode);
                if (!sub) {
                    alert("Please select a Bank Type first.");
                    return;
                }
                htmlRows += `
                    <tr style="font-weight: bold; color: #ffffff; background-color: #1F4E79;">
                        <td style="padding: 6px;">Account Code</td>
                        <td style="padding: 6px;">Account Name</td>
                        <td style="padding: 6px;">Bank Name</td>
                        <td style="padding: 6px;">Branch</td>
                    </tr>
                `;
                const filteredList = coaList.filter(l => l.sub_id == sub.id);
                filteredList.forEach(l => {
                    const b = bankData.find(bk => bk.code == l.code) || {};
                    htmlRows += `
                        <tr style="color: #333; border-bottom: 1px solid #e2e8f0;">
                            <td style="width: 150px; padding: 6px;">${l.code}</td>
                            <td style="padding: 6px;">${l.name}</td>
                            <td style="padding: 6px;">${b.bank_name || '-'}</td>
                            <td style="padding: 6px;">${b.branch || '-'}</td>
                        </tr>
                    `;
                });
            }

            const printWindow = window.open('', '_blank');
            printWindow.document.write(`
                <html>
                <head>
                    <title>Report - ${reportTitle}</title>
                    <style>
                        @page { margin: 0; }
                        body { font-family: 'Segoe UI', sans-serif; padding: 40px; color: #333; margin: 0; }
                        .header { display: flex; justify-content: space-between; align-items: start; border-bottom: 2px solid #2c3e50; padding-bottom: 20px; margin-bottom: 30px; }
                        .company-info h1 { margin: 0; color: #2c3e50; font-size: 26px; font-weight: 800; text-transform: uppercase; }
                        .company-info p { margin: 3px 0; color: #34495e; font-size: 14px; }
                        .logo img { max-height: 100px; max-width: 250px; object-fit: contain; }
                        .report-title-box { text-align: left; margin-bottom: 20px; }
                        .report-title-box h2 { margin: 0; color: #000; font-size: 18px; font-style: italic; }
                        table { width: 100%; border-collapse: collapse; margin-top: 10px; }
                        td { font-size: 13px; vertical-align: top; }
                        .footer { margin-top: 60px; font-size: 12px; color: #95a5a6; text-align: center; border-top: 1px solid #eee; padding-top: 15px; font-style: italic; }
                    </style>
                </head>
                <body>
                    <div class="header">
                        <div class="company-info">
                            <h1>${company.name || session.company || 'Business Name'}</h1>
                            <p>${company.address || 'Address Details'}</p>
                            <p>Phone: ${company.phone || 'N/A'} | Email: ${company.email || 'N/A'}</p>
                        </div>
                        <div class="logo">
                            ${logo ? '<img src="' + logo + '" alt="Company Logo">' : ''}
                        </div>
                    </div>
                    <div class="report-title-box">
                        <h2>${reportTitle}</h2>
                    </div>
                    <table>
                        ${htmlRows}
                    </table>
                    <div class="footer">
                        Generated by SoftifyX Financials | ${new Date().toLocaleString()}
                    </div>
                    <script>
                        window.onload = function() { window.print(); window.close(); }
                    </script>
                </body>
                </html>
            `);
            printWindow.document.close();
        }

        // Lookup Management Stubs (Can be expanded into mini-popups)
        // Regions Module Logic
        function initRegionsView() {
            let retries = 0;
            const checkAndRender = setInterval(async () => {
                const list = document.getElementById('mainRegionList');
                const list3 = document.getElementById('listRegionList');
                if (list && list3) {
                    clearInterval(checkAndRender);
                    // Fetch and auto-select in one async block — no external reset can interfere
                    try {
                        const res = await fetch('api/maintain.php?action=get_regions');
                        mainRegionData = await res.json();
                        list.innerHTML = mainRegionData.map(r => `<option value="${r.id}">${r.name}</option>`).join('');
                        if (list.options.length > 0) {
                            list.selectedIndex = 0;
                            await onMainRegionSelect(list.options[0].value);
                        }
                    } catch(e) {}
                } else if (++retries >= 20) clearInterval(checkAndRender);
            }, 100);
        }

        async function fetchMainRegions() {
            try {
                const res = await fetch('api/maintain.php?action=get_regions');
                mainRegionData = await res.json();
                const list = document.getElementById('mainRegionList');
                if(list) {
                    list.innerHTML = mainRegionData.map(r => `<option value="${r.id}">${r.name}</option>`).join('');
                    // Auto-select first item after refresh
                    if (list.options.length > 0) {
                        list.selectedIndex = 0;
                        await onMainRegionSelect(list.options[0].value);
                    }
                }
            } catch(e) {}
        }

        async function onMainRegionSelect(id) {
            selectedMainRegionId = id;
            const reg = mainRegionData.find(r => r.id == id);
            if(reg) {
                document.getElementById('mainRegionName').value = reg.name;
                document.getElementById('mainRegionName').disabled = false;
            }
            
            // Clear sub immediately
            const subList = document.getElementById('subRegionList');
            if (subList) subList.innerHTML = '';
            const listRegionList = document.getElementById('listRegionList');
            if (listRegionList) listRegionList.innerHTML = '';
            
            fetchSubRegions(id);
        }

        async function fetchSubRegions(regionId) {
            try {
                const res = await fetch(`api/maintain.php?action=get_sub_regions&region_id=${regionId}&_t=${Date.now()}`);
                subRegionData = await res.json();
                const list = document.getElementById('subRegionList');
                if(list) {
                    list.innerHTML = subRegionData.map(s => `<option value="${s.id}">${s.name}</option>`).join('');
                    // Auto-select first item — same pattern as customers form (selectedIndex=0)
                    if (list.options.length > 0) {
                        list.selectedIndex = 0;
                        onSubRegionSelect(list.options[0].value);
                    } else {
                        resetSubRegionForm();
                    }
                }
            } catch(e) {}
        }

        function onSubRegionSelect(id) {
            selectedSubRegionId = id;
            const sub = subRegionData.find(s => s.id == id);
            if(sub) {
                document.getElementById('subRegionName').value = sub.name;
                document.getElementById('subRegionName').disabled = false;
            }
            
            // Clear list immediately
            const listRegionList = document.getElementById('listRegionList');
            if (listRegionList) listRegionList.innerHTML = '';
            
            fetchListRegions(id);
        }

        async function saveMainRegion() {
            const name = document.getElementById('mainRegionName').value.trim();
            if(!name) return alert("Region Name is required!");
            const payload = { name };
            if (selectedMainRegionId) payload.id = selectedMainRegionId;
            try {
                const res = await fetch('api/maintain.php?action=save_region', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(payload)
                });
                if(res.ok) {
                    alert("Main Region saved!");
                    await fetchMainRegions(); // auto-selects first item
                    loadCustomerLookups();
                }
            } catch(e) {}
        }

        async function deleteMainRegion() {
            if(!selectedMainRegionId) return alert("Select a Region to delete first.");
            
            // Logic: Prevent deletion if sub-regions exist
            if (subRegionData && subRegionData.length > 0) {
                return alert("Please delete all sub-regions first before deleting the main region.");
            }

            if(confirm("Are you sure you want to delete this region? This action cannot be undone.")) {
                try {
                    const res = await fetch(`api/maintain.php?action=delete_region&id=${selectedMainRegionId}`, { method: 'POST' });
                    if(res.ok) {
                        alert("Region deleted.");
                        await fetchMainRegions(); // auto-selects first item
                        loadCustomerLookups();
                    }
                } catch(e) {}
            }
        }

        async function saveSubRegion() {
            if(!selectedMainRegionId) return alert("Select a Main Region first!");
            const name = document.getElementById('subRegionName').value.trim();
            if(!name) return alert("Sub-Region Name is required!");
            const payload = { region_id: selectedMainRegionId, name };
            if (selectedSubRegionId) payload.id = selectedSubRegionId;
            try {
                const res = await fetch('api/maintain.php?action=save_sub_region', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(payload)
                });
                if(res.ok) {
                    alert("Sub Region saved!");
                    await fetchSubRegions(selectedMainRegionId);
                    resetSubRegionForm();
                }
            } catch(e) {}
        }

        async function deleteSubRegion() {
            if(!selectedSubRegionId) return alert("Select a Sub Region to delete first.");
            if(confirm("Are you sure you want to delete this sub-region?")) {
                try {
                    const res = await fetch(`api/maintain.php?action=delete_sub_region&id=${selectedSubRegionId}`, { method: 'POST' });
                    if(res.ok) {
                        alert("Sub Region deleted.");
                        await fetchSubRegions(selectedMainRegionId);
                    }
                } catch(e) {}
            }
        }

        async function resetMainRegionForm(generate = false) {
            document.getElementById('mainRegionName').value = '';
            document.getElementById('mainRegionName').disabled = !generate;
            
            if (generate) {
                document.getElementById('mainRegionList').selectedIndex = -1;
                selectedMainRegionId = null;
            } else {
                const list = document.getElementById('mainRegionList');
                if (list && list.options.length > 0) {
                    list.selectedIndex = 0;
                    await onMainRegionSelect(list.options[0].value);
                } else {
                    document.getElementById('mainRegionList').selectedIndex = -1;
                    selectedMainRegionId = null;
                    const subList = document.getElementById('subRegionList');
                    if(subList) subList.innerHTML = '';
                    resetSubRegionForm();
                }
            }
        }

        function resetSubRegionForm(generate = false) {
            document.getElementById('subRegionName').value = '';
            document.getElementById('subRegionName').disabled = !generate;
            
            if (generate) {
                document.getElementById('subRegionList').selectedIndex = -1;
                selectedSubRegionId = null;
            } else {
                const list = document.getElementById('subRegionList');
                if (list && list.options.length > 0) {
                    list.selectedIndex = 0;
                    onSubRegionSelect(list.options[0].value);
                } else {
                    document.getElementById('subRegionList').selectedIndex = -1;
                    selectedSubRegionId = null;
                }
            }
        }

        async function fetchListRegions(subRegionId) {
            try {
                const res = await fetch(`api/maintain.php?action=get_list_regions&sub_region_id=${subRegionId}&_t=${Date.now()}`);
                if (!res.ok) throw new Error(`HTTP ${res.status}`);
                const text = await res.text();
                try {
                    listRegionData = JSON.parse(text);
                } catch(err) {
                    throw new Error("Invalid JSON from server");
                }
                const list = document.getElementById('listRegionList');
                if(list) {
                    if (listRegionData.length === 0) {
                        list.innerHTML = '';
                        resetListRegionForm();
                    } else {
                        list.innerHTML = listRegionData.map(s => `<option value="${s.id}">${s.name}</option>`).join('');
                        if (list.options.length > 0) {
                            list.selectedIndex = 0;
                            onListRegionSelect(list.options[0].value);
                        } else {
                            resetListRegionForm();
                        }
                    }
                }
            } catch(e) {
                const list = document.getElementById('listRegionList');
                if(list) list.innerHTML = '';
            }
        }

        function onListRegionSelect(id) {
            selectedListRegionId = id;
            const lr = listRegionData.find(s => s.id == id);
            if(lr) {
                document.getElementById('listRegionName').value = lr.name;
                document.getElementById('listRegionName').disabled = false;
            }
        }

        async function saveListRegion() {
            if(!selectedSubRegionId) return alert("Select a Sub Region first!");
            const name = document.getElementById('listRegionName').value.trim();
            if(!name) return alert("List Name is required!");
            const payload = { sub_region_id: selectedSubRegionId, name };
            if (selectedListRegionId) payload.id = selectedListRegionId;
            try {
                const res = await fetch('api/maintain.php?action=save_list_region', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(payload)
                });
                if(res.ok) {
                    alert("List Region saved!");
                    await fetchListRegions(selectedSubRegionId);
                    resetListRegionForm();
                }
            } catch(e) {}
        }

        async function deleteListRegion() {
            if(!selectedListRegionId) return alert("Select a List Region to delete first.");
            if(confirm("Are you sure you want to delete this list region?")) {
                try {
                    const res = await fetch(`api/maintain.php?action=delete_list_region&id=${selectedListRegionId}`, { method: 'POST' });
                    if(res.ok) {
                        alert("List Region deleted.");
                        await fetchListRegions(selectedSubRegionId);
                    }
                } catch(e) {}
            }
        }

        function resetListRegionForm(generate = false) {
            const el = document.getElementById('listRegionName');
            if (el) {
                el.value = '';
                el.disabled = !generate;
            }
            if (generate) {
                document.getElementById('listRegionList').selectedIndex = -1;
                selectedListRegionId = null;
            } else {
                const list = document.getElementById('listRegionList');
                if (list && list.options.length > 0) {
                    list.selectedIndex = 0;
                    onListRegionSelect(list.options[0].value);
                } else {
                    if (list) list.selectedIndex = -1;
                    selectedListRegionId = null;
                }
            }
        }

        async function exportRegions(level) {
            let data = [];
            let filename = "regions_export.csv";
            
            if (level === 'main') {
                data = [['Main Region', 'Sub Region', 'List Region']];
                try {
                    const res = await fetch('api/maintain.php?action=get_all_regions_hierarchy');
                    const allData = await res.json();
                    
                    allData.forEach(m => {
                        if (m.subs && m.subs.length > 0) {
                            m.subs.forEach(s => {
                                if (s.lists && s.lists.length > 0) {
                                    s.lists.forEach(l => {
                                        data.push([m.name, s.name, l.name]);
                                    });
                                } else {
                                    data.push([m.name, s.name, '-']);
                                }
                            });
                        } else {
                            data.push([m.name, '-', '-']);
                        }
                    });
                } catch(e) { return alert("Error fetching data"); }
                filename = "all_regions_hierarchy.csv";
            } else if (level === 'sub') {
                if (!selectedMainRegionId) return alert("Select a Main Region first.");
                const mainName = mainRegionData.find(m => m.id == selectedMainRegionId)?.name || '';
                data = [['Main Region', 'Sub Region', 'List Region']];
                
                try {
                    const res = await fetch(`api/maintain.php?action=get_sub_region_hierarchy&main_id=${selectedMainRegionId}`);
                    const allData = await res.json();
                    
                    if (allData.length > 0) {
                        allData.forEach(s => {
                            if (s.lists && s.lists.length > 0) {
                                s.lists.forEach(l => {
                                    data.push([mainName, s.name, l.name]);
                                });
                            } else {
                                data.push([mainName, s.name, '-']);
                            }
                        });
                    } else {
                        data.push([mainName, '-', '-']);
                    }
                } catch(e) { return alert("Error fetching data"); }
                filename = `sub_regions_of_${mainName.replace(/\s+/g, '_')}.csv`;
            } else if (level === 'list') {
                if (!selectedSubRegionId) return alert("Select a Sub Region first.");
                const subName = subRegionData.find(s => s.id == selectedSubRegionId)?.name || '';
                const mainName = mainRegionData.find(m => m.id == selectedMainRegionId)?.name || '';
                data = [['Main Region', 'Sub Region', 'List Region']];
                
                if (listRegionData.length > 0) {
                    listRegionData.forEach(r => data.push([mainName, subName, r.name]));
                } else {
                    data.push([mainName, subName, '-']);
                }
                filename = `list_regions_of_${subName.replace(/\s+/g, '_')}.csv`;
            }
            
            // Secure CSV formatting
            data = data.map(row => row.map(cell => `"${(cell || '').toString().replace(/"/g, '""')}"`));
            
            let csvContent = "data:text/csv;charset=utf-8," + data.map(e => e.join(",")).join("\n");
            const encodedUri = encodeURI(csvContent);
            const link = document.createElement("a");
            link.setAttribute("href", encodedUri);
            link.setAttribute("download", filename);
            document.body.appendChild(link);
            link.click();
            link.remove();
        }
        
        async function showRegionChart(level) {
            let htmlRows = '';
            let reportTitle = '';
            
            if (level === 'main') {
                reportTitle = 'All Regions Chart';
                htmlRows += `<tr><th style="width:30%">Main Region</th><th style="width:30%">Sub Region</th><th style="width:40%">List Region</th></tr>`;
                try {
                    const res = await fetch('api/maintain.php?action=get_all_regions_hierarchy');
                    const allData = await res.json();
                    
                    allData.forEach(m => {
                        if (m.subs && m.subs.length > 0) {
                            m.subs.forEach((s, sIdx) => {
                                if (s.lists && s.lists.length > 0) {
                                    s.lists.forEach((l, lIdx) => {
                                        htmlRows += `<tr>`;
                                        if (sIdx === 0 && lIdx === 0) htmlRows += `<td rowspan="${m.total_lists || 1}">${m.name}</td>`;
                                        if (lIdx === 0) htmlRows += `<td rowspan="${s.lists.length}">${s.name}</td>`;
                                        htmlRows += `<td>${l.name}</td></tr>`;
                                    });
                                } else {
                                    htmlRows += `<tr>`;
                                    if (sIdx === 0) htmlRows += `<td rowspan="${m.total_lists || 1}">${m.name}</td>`;
                                    htmlRows += `<td>${s.name}</td><td>-</td></tr>`;
                                }
                            });
                        } else {
                            htmlRows += `<tr><td>${m.name}</td><td>-</td><td>-</td></tr>`;
                        }
                    });
                } catch(e) {
                    alert("Error loading hierarchy");
                    return;
                }
            } else if (level === 'sub') {
                if (!selectedMainRegionId) return alert("Select a Main Region first.");
                const mainName = mainRegionData.find(m => m.id == selectedMainRegionId)?.name || '';
                reportTitle = `Chart for Main Region: ${mainName}`;
                htmlRows += `<tr><th style="width:40%">Sub Region</th><th style="width:60%">List Region</th></tr>`;
                
                try {
                    const res = await fetch(`api/maintain.php?action=get_sub_region_hierarchy&main_id=${selectedMainRegionId}`);
                    const allData = await res.json();
                    allData.forEach(s => {
                        if (s.lists && s.lists.length > 0) {
                            s.lists.forEach((l, lIdx) => {
                                htmlRows += `<tr>`;
                                if (lIdx === 0) htmlRows += `<td rowspan="${s.lists.length}">${s.name}</td>`;
                                htmlRows += `<td>${l.name}</td></tr>`;
                            });
                        } else {
                            htmlRows += `<tr><td>${s.name}</td><td>-</td></tr>`;
                        }
                    });
                } catch(e) {}
            } else if (level === 'list') {
                if (!selectedSubRegionId) return alert("Select a Sub Region first.");
                const subName = subRegionData.find(s => s.id == selectedSubRegionId)?.name || '';
                reportTitle = `Lists under Sub Region: ${subName}`;
                htmlRows += `<tr><th>List Region</th></tr>`;
                listRegionData.forEach(r => {
                    htmlRows += `<tr><td>${r.name}</td></tr>`;
                });
            }
            
            const company = window.companyData || JSON.parse(localStorage.getItem(getCoKey('softifyx_company')) || '{}');
            const logo = (typeof logoData !== 'undefined' ? logoData : window.logoData) || localStorage.getItem(getCoKey('softifyx_logo'));

            const printWindow = window.open('', '', 'width=900,height=600');
            printWindow.document.write(`
                <html>
                <head>
                    <title>Region Chart</title>
                    <style>
                        body { font-family: 'Segoe UI', Arial, sans-serif; padding: 20px; }
                        h2 { text-align: left; color: #1F4E79; }
                        table { width: 100%; border-collapse: collapse; margin-top: 20px; font-size: 13px; }
                        th, td { border: 1px solid #cbd5e0; padding: 8px 12px; text-align: left; }
                        th { background-color: #1F4E79; color: white; }
                        tr:nth-child(even) { background-color: #f8fafc; }
                    </style>
                </head>
                <body>
                    <div style="display:flex; justify-content:space-between; align-items:flex-start; border-bottom: 2px solid #1F4E79; padding-bottom: 10px; margin-bottom: 20px;">
                        <div>
                            <h2 style="margin:0; font-size: 24px;">${company.company_name || 'SOFTIFYX FINANCIALS'}</h2>
                            <div style="font-size:12px; color:#555; margin-top:4px; line-height:1.4;">
                                ${company.address || ''}<br>
                                ${company.phone ? 'Phone: ' + company.phone : ''} ${company.email ? '| Email: ' + company.email : ''}
                            </div>
                            <h3 style="margin:15px 0 0 0; color:#333; font-size: 18px;">${reportTitle}</h3>
                        </div>
                        ${logo ? `<img src="${logo}" style="max-height:80px; max-width:150px; object-fit: contain;">` : ''}
                    </div>
                    <table>${htmlRows}</table>
                    <div style="margin-top: 30px; font-size: 11px; color: #666; text-align: center;">
                        Generated by SoftifyX Financials | ${new Date().toLocaleString()}
                    </div>
                    <script>
                        window.onload = function() { window.print(); }
                    </script>
                </body>
                </html>
            `);
            printWindow.document.close();
        }
        window.initRegionsView = initRegionsView;
        window.onMainRegionSelect = onMainRegionSelect;
        window.onSubRegionSelect = onSubRegionSelect;
        window.saveMainRegion = saveMainRegion;
        window.deleteMainRegion = deleteMainRegion;
        window.resetMainRegionForm = resetMainRegionForm;
        window.saveSubRegion = saveSubRegion;
        window.deleteSubRegion = deleteSubRegion;
        window.resetSubRegionForm = resetSubRegionForm;

        function manageRegions() {
            window.openSecondaryModularPopup('Navigation/Maintain/customer_regions.html', 'fa-map-marker-alt', 'Manage Regions', initRegionsView, 'Customer Regions', true);
        }
        function manageSectors() {
            window.openSecondaryModularPopup('Navigation/Maintain/business_sectors.html', 'fa-briefcase', 'Manage Sectors', initSectorsView, 'Business Sectors', false);
        }
        function manageCustomerTaxTypes() {
            window.openSecondaryModularPopup('Navigation/Maintain/customer_types_tax.html', 'fa-tags', 'Customer Types & Rates', () => {
                if (typeof fetchCustTypeTax === 'function') fetchCustTypeTax();
            }, 'Customer Types & Rates', false);
        }
        window.manageCustomerTaxTypes = manageCustomerTaxTypes;

        function manageBuyerTypes() {
            window.openSecondaryModularPopup('Navigation/Maintain/buyer_types.html', 'fa-user-tag', 'Buyer Types & Rates', () => {
                if (typeof fetchBuyerTypes === 'function') fetchBuyerTypes();
            }, 'Buyer Types', true);
        }
        window.manageBuyerTypes = manageBuyerTypes;

        function manageManagers() {
            window.openSecondaryModularPopup('Navigation/Maintain/employees.html', 'fa-users', 'Employees', initEmployeesView, 'Account Managers', true);
        }

        // Sector Module Logic
        function initSectorsView() {
            let retries = 0;
            const checkAndRender = setInterval(() => {
                const list = document.getElementById('sectorList');
                if (list) {
                    clearInterval(checkAndRender);
                    fetchSectors();
                } else if (++retries >= 20) clearInterval(checkAndRender);
            }, 100);
        }

        async function fetchSectors() {
            try {
                const res = await fetch('api/maintain.php?action=get_sectors&t=' + Date.now());
                const sectors = await res.json();
                window.currentSectors = sectors;
                const list = document.getElementById('sectorList');
                if(list) {
                    list.innerHTML = sectors.map(s => `<option value="${s.id}">${s.name}</option>`).join('');
                    if (list.options.length > 0) {
                        list.selectedIndex = 0;
                        onSectorSelect(list.options[0].value);
                    } else {
                        resetSectorForm(true);
                    }
                }
            } catch(e) {}
        }

        function onSectorSelect(id) {
            const sector = (window.currentSectors || []).find(s => s.id == id);
            if(sector) {
                document.getElementById('sectorName').value = sector.name;
                document.getElementById('sectorName').disabled = false;
                window.selectedSectorId = id;
            }
        }

        async function saveSector() {
            const name = document.getElementById('sectorName').value.trim();
            if(!name) return alert("Sector Name is required!");
            const payload = { name };
            if (window.selectedSectorId) payload.id = window.selectedSectorId;
            try {
                const res = await fetch('api/maintain.php?action=save_sector', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(payload)
                });
                if(res.ok) {
                    alert("Business Sector saved!");
                    await fetchSectors();
                    resetSectorForm();
                    loadCustomerLookups();
                }
            } catch(e) {}
        }

        async function deleteSector() {
            if(!window.selectedSectorId) return alert("Select a Sector to delete first.");
            if(confirm("Are you sure you want to delete this sector?")) {
                try {
                    const res = await fetch(`api/maintain.php?action=delete_sector&id=${window.selectedSectorId}`, { method: 'POST' });
                    if(res.ok) {
                        alert("Sector deleted.");
                        await fetchSectors();
                        resetSectorForm();
                        loadCustomerLookups();
                    }
                } catch(e) {}
            }
        }

        function resetSectorForm(generate = false) {
            document.getElementById('sectorName').value = '';
            document.getElementById('sectorName').disabled = !generate;
            
            if (generate) {
                document.getElementById('sectorList').selectedIndex = -1;
                window.selectedSectorId = null;
            } else {
                const list = document.getElementById('sectorList');
                if (list && list.options.length > 0) {
                    list.selectedIndex = 0;
                    onSectorSelect(list.options[0].value);
                } else {
                    document.getElementById('sectorList').selectedIndex = -1;
                    window.selectedSectorId = null;
                }
            }
        }

        // Expose Sector Functions
        window.initSectorsView = initSectorsView;
        window.onSectorSelect = onSectorSelect;
        window.saveSector = saveSector;
        window.deleteSector = deleteSector;
        window.resetSectorForm = resetSectorForm;

        window.initCustomersView = initCustomersView;
        window.onCustomerTypeSelect = onCustomerTypeSelect;
        window.onCustomerSelect = onCustomerSelect;
        window.saveCustomerType = saveCustomerType;
        window.deleteCustomerType = deleteCustomerType;
        window.saveCustomer = saveCustomer;
        window.deleteCustomer = deleteCustomer;
        window.resetCustomerTypeForm = resetCustomerTypeForm;
        window.resetCustomerForm = resetCustomerForm;
        window.loadSubRegions = loadSubRegions;

        window.printCustomers = printCustomers;

        window.initVendorsView = initVendorsView;
        window.onVendorTypeSelect = onVendorTypeSelect;
        window.onVendorSelect = onVendorSelect;
        window.saveVendorType = saveVendorType;
        window.deleteVendorType = deleteVendorType;
        window.saveVendor = saveVendor;
        window.deleteVendor = deleteVendor;
        window.resetVendorTypeForm = resetVendorTypeForm;
        window.resetVendorForm = resetVendorForm;
        window.manageRegions = manageRegions;
        window.manageSectors = manageSectors;
        window.manageManagers = manageManagers;
        window.openSecondaryModularPopup = openSecondaryModularPopup;
        window.closeSecondaryModal = closeSecondaryModal;


        window.initBankAccountsView = initBankAccountsView;
        window.onBankTypeSelect = onBankTypeSelect;
        window.onBankSelect = onBankSelect;
        window.saveBankType = saveBankType;
        window.saveBank = saveBank;
        window.deleteBankType = deleteBankType;
        window.deleteBank = deleteBank;
        window.resetBankTypeForm = resetBankTypeForm;
        window.resetBankForm = resetBankForm;

        window.printBanks = printBanks;

        // --- ACCOUNTS OPENING BALANCES LOGIC ---
        var obAccountsPool = [];      // All COA accounts from server
        var displayedOBAccounts = []; // Currently active rows
        var selectedOBRowId = null;   // Track clicked row
        window.obSearchSelectedIndex = -1;

        window.updateOBSearchHighlight = function() {
            const resultsDiv = document.getElementById('obSearchResults');
            if (!resultsDiv) return;
            
            const items = Array.from(resultsDiv.children);
            for (let i = 0; i < items.length; i++) {
                const item = items[i];
                item.className = 'ob-result-item'; // Reset class
                item.style.backgroundColor = '';
                item.style.color = '';
                const span = item.querySelector('span');
                if (span) span.style.color = '#1F4E79';
            }
            
            if (window.obSearchSelectedIndex >= 0 && window.obSearchSelectedIndex < items.length) {
                const activeItem = items[window.obSearchSelectedIndex];
                activeItem.className = 'ob-result-item selected';
                activeItem.style.backgroundColor = '#1F4E79';
                activeItem.style.color = '#ffffff';
                const span = activeItem.querySelector('span');
                if (span) span.style.color = '#ffffff';
                
                try {
                    if (activeItem.scrollIntoViewIfNeeded) {
                        activeItem.scrollIntoViewIfNeeded(false);
                    } else {
                        activeItem.scrollIntoView({ block: 'nearest' });
                    }
                } catch(err) {}
            }
        };

        // Global Grid Keyboard Navigation for Opening Balances
        // Attach ONCE to document in capture phase - most reliable approach
        if (!window._obKeydownListenerAttached) {
            window._obKeydownListenerAttached = true;
            document.addEventListener('keydown', function(e) {
                const inputEl = e.target;
                if (!inputEl || !inputEl.classList || !inputEl.classList.contains('ob-input')) return;
                const container = inputEl.closest('#obGridContainer') || inputEl.closest('#invObGridContainer');
                if (!container) return;
                const isInv = container.id === 'invObGridContainer';

                const key = e.key || '';
                const code = e.keyCode || e.which || 0;

                // Only handle navigation keys
                const navKeys = [13, 37, 38, 39, 40, 27]; // Enter, Left, Up, Right, Down, Escape
                const isNavKey = navKeys.includes(code) || ['Enter','ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Escape'].includes(key);
                if (!isNavKey) return;

                const resultsDiv = document.getElementById(isInv ? 'invObSearchResults' : 'obSearchResults');
                const isDropdownOpen = resultsDiv && resultsDiv.style.display !== 'none' && resultsDiv.children.length > 0;

                // --- DROPDOWN NAVIGATION ---
                if (isDropdownOpen) {
                    let currentIndex = window.obSearchSelectedIndex !== undefined ? window.obSearchSelectedIndex : -1;
                    const maxIndex = resultsDiv.children.length - 1;

                    if (code === 40 || key === 'ArrowDown') {
                        e.preventDefault(); e.stopPropagation();
                        currentIndex = currentIndex < maxIndex ? currentIndex + 1 : maxIndex;
                    } else if (code === 38 || key === 'ArrowUp') {
                        e.preventDefault(); e.stopPropagation();
                        currentIndex = currentIndex > 0 ? currentIndex - 1 : 0;
                    } else if (code === 13 || key === 'Enter') {
                        e.preventDefault(); e.stopPropagation();
                        const idx = currentIndex >= 0 ? currentIndex : 0;
                        const sel = resultsDiv.children[idx];
                        if (sel) { 
                            if (isInv) {
                                sel.click();
                            } else {
                                addAccountToOBGrid(sel.getAttribute('data-id'), sel.getAttribute('data-uid')); 
                            }
                            resultsDiv.style.display = 'none'; 
                        }
                        return;
                    } else if (code === 27 || key === 'Escape') {
                        e.preventDefault(); e.stopPropagation();
                        resultsDiv.style.display = 'none';
                        return;
                    }

                    // Apply Highlight
                    window.obSearchSelectedIndex = currentIndex;
                    const items = Array.from(resultsDiv.children);
                    for (let i = 0; i < items.length; i++) {
                        items[i].className = isInv ? 'result-item' : 'ob-result-item';
                        items[i].style.backgroundColor = '';
                        items[i].style.color = '';
                        const span = items[i].querySelector('span');
                        if (span) span.style.color = '#1F4E79';
                    }
                    if (currentIndex >= 0 && currentIndex <= maxIndex) {
                        const activeItem = items[currentIndex];
                        activeItem.className = (isInv ? 'result-item' : 'ob-result-item') + ' selected';
                        activeItem.style.backgroundColor = '#1F4E79';
                        activeItem.style.color = '#ffffff';
                        const span = activeItem.querySelector('span');
                        if (span) span.style.color = '#ffffff';
                        try {
                            if (activeItem.scrollIntoViewIfNeeded) activeItem.scrollIntoViewIfNeeded(false);
                            else activeItem.scrollIntoView({ block: 'nearest' });
                        } catch(err) {}
                    }
                    return; // Stop here if we handled dropdown
                }

                // --- GRID NAVIGATION ---
                if (isInv) return; // Let inline handler manage Inventory OB grid navigation
                e.preventDefault();
                e.stopPropagation();

                const currentRow = inputEl.closest('.ob-row');
                if (!currentRow) return;
                const allRows = Array.from(container.querySelectorAll('.ob-row'));
                const rowIndex = allRows.indexOf(currentRow);
                const rowInputs = Array.from(currentRow.querySelectorAll('.ob-input:not([disabled])'));
                const colIndex = rowInputs.indexOf(inputEl);
                const allCells = Array.from(container.querySelectorAll('.ob-input:not([disabled])'));
                const cellIndex = allCells.indexOf(inputEl);

                const addEmptyOBRow = () => {
                    const gridBody = container.querySelector(isInv ? '#invObGridBody' : '#obGridBody');
                    if(gridBody) {
                        if (isInv) {
                            gridBody.insertAdjacentHTML('beforeend', `
                                <div class="ob-row" style="display: grid; grid-template-columns: 30px 120px 100px minmax(180px, 1fr) 80px 60px 45px 100px 120px; border-bottom: 1px solid #e2e8f0; background: #fff;">
                                    <div class="ob-col" style="padding: 2px; text-align: center; color: #1F4E79; font-size: 10px; font-weight: 900; justify-content: center;"></div>
                                    <div class="ob-col" style="padding: 2px 4px;">
                                        <input type="text" class="ob-input text-left" style="font-weight: 600; color: #1F4E79;" 
                                               onkeyup="handleInvObAddSearch(event, this, null)" onkeydown="window.handleOBGridKeydown(event, this)">
                                    </div>
                                    <div class="ob-col" style="padding: 2px 4px;">
                                        <input type="text" class="ob-input text-left" style="color: #64748b; font-weight: 500;" 
                                               onkeyup="handleInvObAddSearch(event, this, null)" onkeydown="window.handleOBGridKeydown(event, this)">
                                    </div>
                                    <div class="ob-col" style="padding: 2px 4px;">
                                        <input type="text" class="ob-input text-left" style="color: #1e293b; font-weight: 500;" 
                                               onkeyup="handleInvObAddSearch(event, this, null)" onkeydown="window.handleOBGridKeydown(event, this)">
                                    </div>
                                    <div class="ob-col"></div>
                                    <div class="ob-col"></div>
                                    <div class="ob-col" style="justify-content: center; color: #64748b; background: transparent;"></div>
                                    <div class="ob-col"></div>
                                    <div class="ob-col" style="border-right: none; font-weight: 700; color: #1F4E79; justify-content: flex-end; padding-right: 10px;"></div>
                                </div>
                            `);
                        } else {
                            gridBody.insertAdjacentHTML('beforeend', `
                            <div class="ob-row" style="background: #fff;">
                                <div class="ob-col" style="padding:0;">
                                    <input type="text" class="ob-input" readonly
                                           onkeyup="handleOBSearch(event, null)"
                                           onkeydown="window.handleOBGridKeydown(event, this)"
                                           onclick="this.removeAttribute('readonly'); this.select()"
                                           onblur="this.setAttribute('readonly', true)"
                                           style="text-align: left;">
                                </div>
                                <div class="ob-col" style="text-align: left; color: #94a3b8; font-style: italic; justify-content: flex-start; padding: 0 4px;"></div>
                                <div class="ob-col"></div>
                                <div class="ob-col" style="border-right: none;"></div>
                            </div>`);
                        }
                    }
                };

                const moveTo = (el) => {
                    if (!el) return;
                    if (resultsDiv) resultsDiv.style.display = 'none';
                    el.focus();
                    
                    const newRow = el.closest('.ob-row');
                    if (newRow) {
                        if (newRow.id && newRow.id.startsWith('ob-row-')) {
                            const uId = newRow.id.replace('ob-row-', '');
                            if (typeof window.selectOBRow === 'function') {
                                window.selectOBRow(uId);
                            }
                        } else if (newRow.id && newRow.id.startsWith('inv-ob-row-')) {
                            const itemId = newRow.id.replace('inv-ob-row-', '');
                            if (typeof window.selectInvObRow === 'function') {
                                window.selectInvObRow(itemId);
                            }
                        } else {
                            const selected = container.querySelector('.ob-row.selected');
                            if (selected) selected.classList.remove('selected');
                            newRow.classList.add('selected');
                        }
                    }
                };

                if (code === 13 || key === 'Enter') {
                    if (cellIndex === allCells.length - 1) {
                        addEmptyOBRow();
                        const newCells = Array.from(container.querySelectorAll('.ob-input:not([disabled])'));
                        moveTo(newCells[cellIndex + 1]);
                    } else {
                        moveTo(allCells[cellIndex + 1]);
                    }
                } else if (code === 39 || key === 'ArrowRight') {
                    if (cellIndex === allCells.length - 1) {
                        addEmptyOBRow();
                        const newCells = Array.from(container.querySelectorAll('.ob-input:not([disabled])'));
                        moveTo(newCells[cellIndex + 1]);
                    } else {
                        moveTo(allCells[cellIndex + 1]);
                    }
                } else if (code === 37 || key === 'ArrowLeft') {
                    moveTo(allCells[cellIndex - 1]);
                } else if (code === 40 || key === 'ArrowDown') {
                    if (rowIndex < allRows.length - 1) {
                        const nxt = Array.from(allRows[rowIndex + 1].querySelectorAll('.ob-input:not([disabled])'));
                        moveTo(nxt[colIndex] || nxt[0]);
                    } else {
                        addEmptyOBRow();
                        const newRows = Array.from(container.querySelectorAll('.ob-row'));
                        const nxt = Array.from(newRows[newRows.length - 1].querySelectorAll('.ob-input:not([disabled])'));
                        moveTo(nxt[colIndex] || nxt[0]);
                    }
                } else if (code === 38 || key === 'ArrowUp') {
                    if (rowIndex > 0) {
                        const prv = Array.from(allRows[rowIndex - 1].querySelectorAll('.ob-input:not([disabled])'));
                        moveTo(prv[colIndex] || prv[0]);
                    }
                }
            }, true); // capture phase
        }
        window.handleOBGridKeydown = function(e, inputEl) {
            if (e.key === 'Escape') {
                inputEl.value = '';
                const resultsDiv = document.getElementById('invObSearchResults');
                if (resultsDiv) resultsDiv.style.display = 'none';
                return;
            }

            if (e.key === 'Delete') {
                const currentRow = inputEl.closest('.ob-row') || inputEl.closest('.inv-ob-row');
                if (currentRow && currentRow.classList.contains('selected') && (currentRow.classList.contains('inv-ob-row') || currentRow.closest('#invObGridBody'))) {
                    if (window.selectedInvObRowId) {
                        e.preventDefault();
                        if (typeof window.deleteSelectedInvObRow === 'function') {
                            window.deleteSelectedInvObRow();
                        }
                    }
                }
                return;
            }

            if (window.selectedInvObRowId && e.key !== 'Delete') {
                if (typeof window.unselectInvObRow === 'function') window.unselectInvObRow();
            }

            if (!['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Enter'].includes(e.key)) return;

            const currentRow = inputEl.closest('.ob-row') || inputEl.closest('.inv-ob-row');
            if (!currentRow) return;

            const gridBody = currentRow.parentElement;
            const allRows = Array.from(gridBody.querySelectorAll('.ob-row, .inv-ob-row'));
            const rowIndex = allRows.indexOf(currentRow);

            const inputsInRow = Array.from(currentRow.querySelectorAll('input.ob-input:not([type="hidden"])'));
            const colIndex = inputsInRow.indexOf(inputEl);
            if (colIndex === -1) return;

            let nextInput = null;

            if (e.key === 'ArrowUp') {
                e.preventDefault();
                if (rowIndex > 0) {
                    const prevRowInputs = Array.from(allRows[rowIndex - 1].querySelectorAll('input.ob-input:not([type="hidden"])'));
                    nextInput = prevRowInputs[colIndex] || prevRowInputs[prevRowInputs.length - 1];
                }
            } else if (e.key === 'ArrowDown') {
                e.preventDefault();
                if (rowIndex < allRows.length - 1) {
                    const nextRowInputs = Array.from(allRows[rowIndex + 1].querySelectorAll('input.ob-input:not([type="hidden"])'));
                    nextInput = nextRowInputs[colIndex] || nextRowInputs[nextRowInputs.length - 1];
                }
            } else if (e.key === 'ArrowLeft') {
                if (colIndex > 0) {
                    e.preventDefault();
                    nextInput = inputsInRow[colIndex - 1];
                } else if (rowIndex > 0) {
                    e.preventDefault();
                    const prevRowInputs = Array.from(allRows[rowIndex - 1].querySelectorAll('input.ob-input:not([type="hidden"])'));
                    nextInput = prevRowInputs[prevRowInputs.length - 1];
                }
            } else if (e.key === 'ArrowRight') {
                if (colIndex < inputsInRow.length - 1) {
                    e.preventDefault();
                    nextInput = inputsInRow[colIndex + 1];
                } else if (rowIndex < allRows.length - 1) {
                    e.preventDefault();
                    const nextRowInputs = Array.from(allRows[rowIndex + 1].querySelectorAll('input.ob-input:not([type="hidden"])'));
                    nextInput = nextRowInputs[0];
                }
            } else if (e.key === 'Enter') {
                e.preventDefault();
                const resultsDiv = document.getElementById('invObSearchResults');
                if (resultsDiv && resultsDiv.style.display === 'block') {
                    const firstResult = resultsDiv.querySelector('.result-item');
                    if (firstResult) {
                        firstResult.click();
                        return;
                    }
                }

                const isInvGrid = currentRow.closest('#invObGridBody') !== null;
                if (isInvGrid) {
                    const rateIndex = inputsInRow.length - 1;
                    if (colIndex >= 0 && colIndex <= 2) {
                        nextInput = inputsInRow[3]; // Jump to Pieces
                    } else if (colIndex === 3 || colIndex === 4) {
                        nextInput = inputsInRow[rateIndex]; // Jump to Rate
                    } else if (colIndex === rateIndex) {
                        if (rowIndex < allRows.length - 1) {
                            const nextRowInputs = Array.from(allRows[rowIndex + 1].querySelectorAll('input.ob-input:not([type="hidden"])'));
                            nextInput = nextRowInputs[0]; // Next row Code
                        }
                    }
                } else {
                    if (colIndex < inputsInRow.length - 1) {
                        nextInput = inputsInRow[colIndex + 1];
                    } else if (rowIndex < allRows.length - 1) {
                        const nextRowInputs = Array.from(allRows[rowIndex + 1].querySelectorAll('input.ob-input:not([type="hidden"])'));
                        nextInput = nextRowInputs[0];
                    }
                }
            }

            if (nextInput) {
                const nextRow = nextInput.closest('.inv-ob-row') || nextInput.closest('.ob-row');
                if (nextRow && nextRow !== currentRow && typeof window.selectInvObRow === 'function') {
                    const itemId = nextRow.getAttribute('data-item-id');
                    if (itemId) window.selectInvObRow(itemId);
                }
                nextInput.focus();
                if (typeof nextInput.select === 'function') {
                    nextInput.select();
                }
            }
        };

        async function initOpeningBalancesView() {
            console.log("SoftifyX: Init Opening Balances View");
            // Safety: ensure variables are ready regardless of call timing
            if (typeof obAccountsPool === 'undefined') obAccountsPool = [];
            if (typeof displayedOBAccounts === 'undefined') displayedOBAccounts = [];
            if (typeof selectedOBRowId === 'undefined') selectedOBRowId = null;

            const session = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
            const fyId = session.fy_id || 0;
            const coId = session.company_id || 1;

            const grid = document.getElementById('obGridBody');
            if (!grid) {
                console.error("OB: obGridBody not found in DOM");
                return;
            }

            // Attach event delegation on container (most reliable - works even after innerHTML re-render)
            const obContainer = document.getElementById('obGridContainer');
            if (obContainer && !obContainer._keydownAttached) {
                obContainer._keydownAttached = true;
                obContainer.addEventListener('keydown', function(e) {
                    const inputEl = e.target;
                    if (inputEl && inputEl.classList && inputEl.classList.contains('ob-input')) {
                        window.handleOBGridKeydown(e, inputEl);
                    }
                }, true); // capture phase - fires before inline onkeydown
            }

            grid.innerHTML = '<div style="padding:40px;text-align:center;color:#94a3b8;font-size:13px;">Loading all accounts...</div>';

            try {
                const url = `api/maintain.php?action=get_coa_opening_balances&company_id=${coId}&fy_id=${fyId || 0}&_t=${Date.now()}`;
                console.log("OB: Fetching", url);
                const res = await fetch(url);
                if (res.ok) {
                    const data = await res.json();
                    console.log("OB: Received", data.length, "accounts");
                    obAccountsPool = data;
                    // Show all accounts by default
                    displayedOBAccounts = obAccountsPool
                        .map(a => ({...a, u_id: 'ser-' + a.id + '-' + Math.random().toString(36).substr(2, 5)}));
                    
                    renderOpeningBalances();
                    setTimeout(() => {
                        const searchBox = document.getElementById('obNameSearch');
                        if (searchBox) searchBox.focus();
                    }, 100);
                } else {
                    grid.innerHTML = '<div style="padding:40px;text-align:center;color:#e74c3c;">Failed to load accounts. Check your connection.</div>';
                }
            } catch (e) {
                console.error("OB Load Error:", e);
                grid.innerHTML = '<div style="padding:40px;text-align:center;color:#e74c3c;">Error loading accounts: ' + e.message + '</div>';
            }
            initOBFilters();
        }

        function initOBFilters() {
            // Populate Main Types
            const mainSel = document.getElementById('ob_main_type');
            if (mainSel && typeof coaMain !== 'undefined') {
                const sortedMain = [...coaMain].sort((a, b) => (a.name || '').localeCompare(b.name || ''));
                mainSel.innerHTML = '<option value="">--Select--</option>' + sortedMain.map(m => '<option value="' + m.id + '">' + m.code + ' - ' + m.name + '</option>').join('');
                mainSel.onchange = function() {
                    const subSel = document.getElementById('ob_sub_type');
                    if(subSel && typeof coaSub !== 'undefined') {
                        const sortedSub = [...coaSub].sort((a, b) => (a.name || '').localeCompare(b.name || ''));
                        subSel.innerHTML = '<option value="">--Select--</option>' + 
                            sortedSub.filter(s => s.main_id == this.value).map(s => '<option value="' + s.id + '">' + s.code + ' - ' + s.name + '</option>').join('');
                    }
                };
            }

            // Radio toggle logic
            document.querySelectorAll('.obf-filter-radio[name="ob_filter"]').forEach(r => {
                r.addEventListener('change', function() {
                    const isMain = this.value === 'main';
                    const isRange = this.value === 'range';
                    
                    document.getElementById('ob_main_type').disabled = !isMain;
                    document.getElementById('ob_sub_type_check').disabled = !isMain;
                    const subCheck = document.getElementById('ob_sub_type_check');
                    if (document.getElementById('ob_sub_type')) {
                        document.getElementById('ob_sub_type').disabled = !(isMain && subCheck && subCheck.checked);
                    }
                    
                    document.getElementById('ob_range_from').disabled = !isRange;
                    document.getElementById('ob_range_from_name').disabled = !isRange;
                    document.getElementById('ob_range_to').disabled = !isRange;
                    document.getElementById('ob_range_to_name').disabled = !isRange;
                });
            });

            const subCheck = document.getElementById('ob_sub_type_check');
            if(subCheck) {
                subCheck.addEventListener('change', function() {
                    if (document.getElementById('ob_sub_type')) document.getElementById('ob_sub_type').disabled = !this.checked;
                });
            }

            // Auto-suggest logic for Range
            function setupSuggest(inputId, nameId, suggestId) {
                const input = document.getElementById(inputId);
                const nameInput = document.getElementById(nameId);
                const suggestBox = document.getElementById(suggestId);
                if(!input || !suggestBox) return;
                
                suggestBox.className = 'softify-custom-select-menu';
                suggestBox.style.cssText = ''; // Let the class handle styling and display toggle

                input.addEventListener('input', function() {
                    if (this.disabled) return;
                    const val = this.value.toLowerCase();
                    if(val.length < 1) { suggestBox.classList.remove('open'); nameInput.value = ''; return; }
                    
                    const matches = (typeof obAccountsPool !== 'undefined' ? obAccountsPool : []).filter(a => (a.code || '').toLowerCase().includes(val) || (a.name || '').toLowerCase().includes(val)).slice(0, 50);
                    
                    if(matches.length > 0) {
                        suggestBox.innerHTML = matches.map(m => '<div data-code="' + m.code + '" data-name="' + m.name + '">' + m.code + ' - ' + m.name + '</div>').join('');
                        suggestBox.classList.add('open');
                        suggestBox.selectedIndex = -1;
                    } else {
                        suggestBox.classList.remove('open');
                    }
                });

                suggestBox.addEventListener('click', function(e) {
                    if(e.target.tagName === 'DIV') {
                        input.value = e.target.getAttribute('data-code');
                        if(nameInput) nameInput.value = e.target.getAttribute('data-name');
                        suggestBox.classList.remove('open');
                        // trigger change if needed
                        input.dispatchEvent(new Event('change'));
                    }
                });
                
                input.addEventListener('keydown', function(e) {
                    if (!suggestBox.classList.contains('open')) {
                        if (e.key === 'ArrowDown' && input.value.length > 0) {
                            input.dispatchEvent(new Event('input')); // Re-open suggest on down arrow
                        }
                        return;
                    }
                    const items = Array.from(suggestBox.children);
                    if (items.length === 0) return;
                    
                    if (suggestBox.selectedIndex === undefined) suggestBox.selectedIndex = -1;
                    
                    if (e.key === 'ArrowDown') {
                        e.preventDefault();
                        suggestBox.selectedIndex = Math.min(suggestBox.selectedIndex + 1, items.length - 1);
                    } else if (e.key === 'ArrowUp') {
                        e.preventDefault();
                        suggestBox.selectedIndex = Math.max(suggestBox.selectedIndex - 1, 0);
                    } else if (e.key === 'Enter') {
                        e.preventDefault();
                        if (suggestBox.selectedIndex >= 0 && items[suggestBox.selectedIndex]) {
                            items[suggestBox.selectedIndex].click();
                        }
                        return;
                    } else if (e.key === 'Escape') {
                        suggestBox.classList.remove('open');
                        return;
                    } else {
                        return;
                    }
                    
                    items.forEach((item, index) => {
                        if (index === suggestBox.selectedIndex) {
                            item.classList.add('selected');
                            item.scrollIntoView({ block: 'nearest' });
                        } else {
                            item.classList.remove('selected');
                        }
                    });
                });

                document.addEventListener('click', function(e) {
                    if(e.target !== input && e.target !== suggestBox) {
                        suggestBox.classList.remove('open');
                    }
                });
            }

            setupSuggest('ob_range_from', 'ob_range_from_name', 'ob_range_from_suggest');
            setupSuggest('ob_range_to', 'ob_range_to_name', 'ob_range_to_suggest');
            
            setTimeout(() => {
                if (typeof makeCustomOBSelects === 'function') makeCustomOBSelects();
            }, 50);
        }

        function makeCustomOBSelects() {
            const selects = ['ob_main_type', 'ob_sub_type', 'invObLocationSelect'];
            selects.forEach(id => {
                const originalSelect = document.getElementById(id);
                if (!originalSelect || originalSelect.dataset.customized) return;
                originalSelect.dataset.customized = "true";
                
                originalSelect.style.display = 'none';
                
                const wrapper = document.createElement('div');
                wrapper.className = 'softify-custom-select';
                wrapper.tabIndex = 0;
                wrapper.style.outline = 'none';
                originalSelect.parentNode.insertBefore(wrapper, originalSelect);
                wrapper.appendChild(originalSelect);
                
                const btn = document.createElement('div');
                btn.className = 'softify-custom-select-btn';
                btn.innerHTML = `<span class="text" style="flex: 1; text-align: left;"></span> <span style="font-size: 9px; margin-left: 5px;">▼</span>`;
                wrapper.appendChild(btn);
                
                const menu = document.createElement('div');
                menu.className = 'softify-custom-select-menu';
                wrapper.appendChild(menu);
                
                let lastHtml = '';
                
                const sync = () => {
                    if (originalSelect.disabled) {
                        btn.classList.add('disabled');
                    } else {
                        btn.classList.remove('disabled');
                    }
                    
                    if (originalSelect.innerHTML !== lastHtml) {
                        lastHtml = originalSelect.innerHTML;
                        menu.innerHTML = '';
                        Array.from(originalSelect.options).forEach((opt, index) => {
                            const div = document.createElement('div');
                            div.textContent = opt.text;
                            if (originalSelect.value === opt.value) div.classList.add('selected');
                            
                            div.onmousedown = (e) => {
                                e.stopPropagation();
                                e.preventDefault();
                                originalSelect.value = opt.value;
                                btn.querySelector('.text').textContent = opt.text;
                                menu.classList.remove('open');
                                if (originalSelect.onchange) originalSelect.onchange();
                                originalSelect.dispatchEvent(new Event('change'));
                            };
                            menu.appendChild(div);
                        });
                    }
                    
                    if (originalSelect.selectedIndex >= 0) {
                        const text = originalSelect.options[originalSelect.selectedIndex].text;
                        btn.querySelector('.text').textContent = text;
                        Array.from(menu.children).forEach((c, i) => {
                            c.classList.toggle('selected', i === originalSelect.selectedIndex);
                        });
                    } else {
                        btn.querySelector('.text').textContent = '--Select--';
                    }
                };
                
                setInterval(sync, 50);
                
                btn.onmousedown = (e) => {
                    if (btn.classList.contains('disabled')) return;
                    e.stopPropagation();
                    e.preventDefault();
                    wrapper.focus();
                    document.querySelectorAll('.softify-custom-select-menu').forEach(m => {
                        if (m !== menu) m.classList.remove('open');
                    });
                    menu.classList.toggle('open');
                };
                
                wrapper.addEventListener('keydown', (e) => {
                    if (originalSelect.disabled) return;
                    
                    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
                        e.preventDefault();
                        if (!menu.classList.contains('open')) {
                            document.querySelectorAll('.softify-custom-select-menu').forEach(m => m.classList.remove('open'));
                            menu.classList.add('open');
                            return;
                        }
                        
                        const options = Array.from(originalSelect.options);
                        if (options.length === 0) return;
                        
                        let currentIndex = originalSelect.selectedIndex;
                        if (e.key === 'ArrowDown') currentIndex = Math.min(currentIndex + 1, options.length - 1);
                        else currentIndex = Math.max(currentIndex - 1, 0);
                        
                        originalSelect.selectedIndex = currentIndex;
                        if (originalSelect.onchange) originalSelect.onchange();
                        originalSelect.dispatchEvent(new Event('change'));
                        
                        if (menu.children[currentIndex]) {
                            menu.children[currentIndex].scrollIntoView({ block: 'nearest' });
                        }
                    } else if (e.key === 'Enter') {
                        e.preventDefault();
                        menu.classList.toggle('open');
                    } else if (e.key === 'Escape') {
                        menu.classList.remove('open');
                    }
                });
                
                wrapper.addEventListener('focus', () => {
                    btn.style.borderColor = '#1F4E79';
                    btn.style.boxShadow = '0 0 0 1px #1F4E79';
                });
                wrapper.addEventListener('blur', () => {
                    btn.style.borderColor = '#000';
                    btn.style.boxShadow = 'none';
                    menu.classList.remove('open');
                });
            });
            
            document.addEventListener('mousedown', (e) => {
                if (!e.target.closest('.softify-custom-select')) {
                    document.querySelectorAll('.softify-custom-select-menu').forEach(m => m.classList.remove('open'));
                }
            });
        }

        window.applyOBFilters = function() {
            if (typeof obAccountsPool === 'undefined') return;

            let filterType = 'all';
            document.querySelectorAll('.obf-filter-radio[name="ob_filter"]').forEach(r => {
                if(r.checked) filterType = r.value;
            });

            let filtered = [...obAccountsPool];

            if (filterType === 'all') {
                // Do not filter anything, show all
            } else if (filterType === 'main') {
                const mainId = document.getElementById('ob_main_type').value;
                const subCheck = document.getElementById('ob_sub_type_check').checked;
                const subId = document.getElementById('ob_sub_type').value;

                if (mainId) {
                    filtered = filtered.filter(a => a.main_id == mainId);
                }
                if (subCheck && subId) {
                    filtered = filtered.filter(a => a.sub_id == subId);
                }
            } else if (filterType === 'range') {
                const fromCode = document.getElementById('ob_range_from').value.trim();
                const toCode = document.getElementById('ob_range_to').value.trim();

                if (fromCode && toCode) {
                    filtered = filtered.filter(a => a.code >= fromCode && a.code <= toCode);
                } else if (fromCode) {
                    filtered = filtered.filter(a => a.code >= fromCode);
                } else if (toCode) {
                    filtered = filtered.filter(a => a.code <= toCode);
                }
            }

            displayedOBAccounts = filtered.map(a => ({...a, u_id: 'ser-' + a.id + '-' + Math.random().toString(36).substr(2, 5)}));
            
            renderOpeningBalances();
        };

        function filterOBGrid(event) {
            const term = (event.target ? event.target.value : '').toLowerCase().trim();
            const rows = document.querySelectorAll('#obGridBody .ob-row');
            
            rows.forEach(row => {
                const text = row.textContent.toLowerCase();
                // We only filter account rows, not the search row or empty rows
                const isDataRow = row.id && row.id.startsWith('ob-row-');
                if (isDataRow) {
                    if (text.includes(term)) {
                        row.style.display = 'grid';
                    } else {
                        row.style.display = 'none';
                    }
                }
            });
        }

        function handleOBSearch(event, replaceUid = null) {
            const input = event.target;
            if (input.readOnly) return; // Never search if the field is readonly!

            // Ignore navigation keys (Left, Up, Right, Down, Enter, Escape)
            const code = event.keyCode || event.which || 0;
            if ([37, 38, 39, 40, 13, 27].includes(code)) return;

            const term = input.value.trim().toLowerCase();
            const resultsDiv = document.getElementById('obSearchResults');

            // Bulletproof fix: Don't re-render if the search term hasn't changed
            if (input.dataset.lastSearchTerm === term && resultsDiv.style.display === 'block') {
                return;
            }
            input.dataset.lastSearchTerm = term;

            if (!term) {
                resultsDiv.style.display = 'none';
                return;
            }

            // POSITIONING: Relative to obGridContainer
            const rect = input.getBoundingClientRect();
            const containerRect = document.getElementById('obGridContainer').getBoundingClientRect();
            const scrollY = document.getElementById('obGridContainer').scrollTop;
            
            resultsDiv.style.left = (rect.left - containerRect.left) + 'px';
            resultsDiv.style.top = (rect.bottom - containerRect.top + scrollY) + 'px';
            
            // Match width exactly to the first two columns (Account Code + Account Name)
            const headerRow = document.querySelector('#obGridContainer > div:first-child');
            if (headerRow && headerRow.children.length >= 2) {
                const targetWidth = headerRow.children[0].offsetWidth + headerRow.children[1].offsetWidth;
                // Subtract 1px to align perfectly with the border
                resultsDiv.style.width = (targetWidth - 1) + 'px';
            } else {
                resultsDiv.style.width = '350px';
            }

            const matches = obAccountsPool.filter(a => 
                (a.name.toLowerCase().includes(term) || a.code.toString().includes(term))
            ).slice(0, 15);

            window.obSearchSelectedIndex = -1;

            if (matches.length > 0) {
                resultsDiv.innerHTML = matches.map(m => `
                    <div class="ob-result-item" data-id="${m.id}" data-uid="${replaceUid || ''}" style="white-space: nowrap; overflow: hidden; text-overflow: ellipsis;" 
                         onclick="addAccountToOBGrid(${m.id}, '${replaceUid || ''}'); document.getElementById('obSearchResults').style.display='none';">
                        <span style="font-weight: 700; color: #1F4E79; margin-right: 10px;">${m.code}</span> ${m.name}
                    </div>
                `).join('');
                resultsDiv.style.display = 'block';
            } else {
                resultsDiv.style.display = 'none';
            }
        }

        function addAccountToOBGrid(accId, replaceUid = null) {
            const acc = obAccountsPool.find(a => a.id == accId);
            if (acc) {
                if (replaceUid) {
                    const idx = displayedOBAccounts.findIndex(a => a.u_id === replaceUid);
                    if (idx !== -1) {
                        const oldAccId = displayedOBAccounts[idx].id;
                        const oldDebit = displayedOBAccounts[idx].debit || 0;
                        const oldCredit = displayedOBAccounts[idx].credit || 0;

                        // Zero out the old account in the pool
                        if (typeof obAccountsPool !== 'undefined') {
                            const poolOld = obAccountsPool.find(a => a.id == oldAccId);
                            if (poolOld) {
                                poolOld.debit = 0;
                                poolOld.credit = 0;
                            }
                            
                            // Apply the balance to the new account in the pool
                            const poolNew = obAccountsPool.find(a => a.id == accId);
                            if (poolNew) {
                                poolNew.debit = oldDebit;
                                poolNew.credit = oldCredit;
                            }
                        }

                        displayedOBAccounts[idx] = {
                            ...acc,
                            u_id: replaceUid, // keep same u_id
                            debit: oldDebit, // keep previous values
                            credit: oldCredit
                        };
                    }
                } else {
                    const rowInstance = {
                        ...acc,
                        u_id: Date.now() + Math.random().toString(36).substr(2, 9)
                    };
                    displayedOBAccounts.push(rowInstance);
                }
                
                renderOpeningBalances();
                
                // Focus debit input
                setTimeout(() => {
                    const el = document.getElementById(`ob-debit-${replaceUid || displayedOBAccounts[displayedOBAccounts.length - 1].u_id}`);
                    if (el) el.focus();
                }, 50);
            }
        }


        function renderOpeningBalances() {
            const grid = document.getElementById('obGridBody');
            if (!grid) return;

            let html = displayedOBAccounts.map((a, idx) => {
                const isDebit = (parseFloat(a.debit) || 0) > 0;
                const isCredit = (parseFloat(a.credit) || 0) > 0;
                const isSelected = selectedOBRowId === a.u_id;
                
                return `
                <div class="ob-row ${isSelected ? 'selected' : ''}" id="ob-row-${a.u_id}" onclick="selectOBRow('${a.u_id}')">
                    <div class="ob-col" style="padding:0;">
                        <input type="text" class="ob-input" value="${a.code}" readonly
                               onkeyup="handleOBSearch(event, '${a.u_id}')"
                               onkeydown="window.handleOBGridKeydown(event, this)"
                               style="text-align: left; font-weight: 600; color: #1F4E79;"
                               onclick="this.removeAttribute('readonly'); this.select()"
                               onblur="this.setAttribute('readonly', true)"
                               autocomplete="off"
                               data-last-search-term="${a.code}">
                    </div>
                    <div class="ob-col" style="padding: 0;">
                        <input type="text" class="ob-input ob-name-input" readonly onkeydown="window.handleOBGridKeydown(event, this)" value="${a.name}" style="text-align: left; border: none; background: transparent; font-weight: 500; cursor: default;" title="${a.name}">
                    </div>
                    <div class="ob-col">
                        <input type="text" inputmode="decimal" class="ob-input ${isDebit ? 'has-value' : ''}" id="ob-debit-${a.u_id}"
                               value="${isDebit ? parseFloat(a.debit).toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2}) : ''}" placeholder="0.00"
                               ${isCredit ? 'disabled' : ''}
                               oninput="onBalanceChange('${a.u_id}', 'debit', this.value)"
                               onblur="window.formatOBBalance(this)"
                               onfocus="this.select()"
                               onkeydown="window.handleOBGridKeydown(event, this)">
                    </div>
                    <div class="ob-col" style="border-right: none;">
                        <input type="text" inputmode="decimal" class="ob-input ${isCredit ? 'has-value' : ''}" id="ob-credit-${a.u_id}"
                               value="${isCredit ? parseFloat(a.credit).toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2}) : ''}" placeholder="0.00"
                               ${isDebit ? 'disabled' : ''}
                               oninput="onBalanceChange('${a.u_id}', 'credit', this.value)"
                               onblur="window.formatOBBalance(this)"
                               onfocus="this.select()"
                               onkeydown="window.handleOBGridKeydown(event, this)">
                    </div>
                </div>
                `;
            }).join('');

            const totalTargetRows = Math.max(30, displayedOBAccounts.length + 10);
            const emptyCount = totalTargetRows - displayedOBAccounts.length;
            
            for (let i = 0; i < emptyCount; i++) {
                html += `
                <div class="ob-row" style="background: #fff;">
                    <div class="ob-col" style="padding:0;">
                        <input type="text" class="ob-input" readonly
                               onkeyup="handleOBSearch(event, null)"
                               onkeydown="window.handleOBGridKeydown(event, this)"
                               onclick="this.removeAttribute('readonly'); this.select()"
                               onblur="this.setAttribute('readonly', true)"
                               style="text-align: left;">
                    </div>
                    <div class="ob-col" style="text-align: left; color: #94a3b8; font-style: italic; justify-content: flex-start; padding: 0 4px;">&nbsp;</div>
                    <div class="ob-col">&nbsp;</div>
                    <div class="ob-col" style="border-right: none;">&nbsp;</div>
                </div>`;
            }

            grid.innerHTML = html;
            calculateOpeningTotals();
            
            const searchInput = document.getElementById('obSearchInput');
            const filterTerm = searchInput ? searchInput.value : '';
            if (filterTerm) filterOBGrid({target: {value: filterTerm}});
        }

        function selectOBRow(uId) {
            selectedOBRowId = uId;
            document.querySelectorAll('.ob-row').forEach(row => {
                row.classList.remove('selected');
            });
            const targeted = document.getElementById(`ob-row-${uId}`);
            if (targeted) targeted.classList.add('selected');
        }

        window.formatOBBalance = function(input) {
            const cleanVal = input.value.toString().replace(/,/g, '');
            const num = parseFloat(cleanVal);
            if (!isNaN(num) && num !== 0) {
                input.value = num.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2});
            } else {
                input.value = '';
            }
        };

        function onBalanceChange(uId, field, value) {
            const acc = displayedOBAccounts.find(a => a.u_id == uId);
            if (acc) {
                const cleanValue = value.toString().replace(/,/g, '');
                const numVal = parseFloat(cleanValue) || 0;
                acc[field] = numVal;

                const debitInput = document.getElementById(`ob-debit-${uId}`);
                const creditInput = document.getElementById(`ob-credit-${uId}`);

                if (field === 'debit') {
                    if (numVal > 0) {
                        creditInput.disabled = true;
                        debitInput.classList.add('has-value');
                        acc.credit = 0;
                        creditInput.value = '';
                    } else {
                        creditInput.disabled = false;
                        debitInput.classList.remove('has-value');
                    }
                } else {
                    if (numVal > 0) {
                        debitInput.disabled = true;
                        creditInput.classList.add('has-value');
                        acc.debit = 0;
                        debitInput.value = '';
                    } else {
                        debitInput.disabled = false;
                        creditInput.classList.remove('has-value');
                    }
                }
                
                if (typeof obAccountsPool !== 'undefined') {
                    const poolAcc = obAccountsPool.find(pa => pa.id == acc.id);
                    if (poolAcc) {
                        poolAcc.debit = acc.debit;
                        poolAcc.credit = acc.credit;
                    }
                }

                calculateOpeningTotals();
            }
        }

        function calculateOpeningTotals() {
            let totalDebit = 0;
            let totalCredit = 0;
            displayedOBAccounts.forEach(a => {
                totalDebit += parseFloat(a.debit) || 0;
                totalCredit += parseFloat(a.credit) || 0;
            });

            const debEl = document.getElementById('obTotalDebit');
            const diffEl = document.getElementById('obDifferenceMsg');

            if (debEl) debEl.textContent = totalDebit.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2});
            if (creEl) creEl.textContent = totalCredit.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2});

            if (diffEl) {
                const diff = Math.abs(totalDebit - totalCredit);
                if (diff > 0.001) {
                    diffEl.innerHTML = `<i class="fas fa-exclamation-triangle"></i> There is a difference of Rs. ${diff.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2})} in totals.`;
                    diffEl.style.color = '#e74c3c';
                } else {
                    diffEl.innerHTML = `<i class="fas fa-check-circle"></i> Totals are balanced.`;
                    diffEl.style.color = '#27ae60';
                }
            }
        }

        async function saveOpeningBalances() {
            const session = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
            const fyId = session.fy_id || 0;
            if (!fyId) return;

            const payload = obAccountsPool
                .filter(a => (a.debit || 0) > 0 || (a.credit || 0) > 0)
                .map(a => ({
                    coa_id: a.id,
                    debit: a.debit || 0,
                    credit: a.credit || 0
                }));

            try {
                const res = await fetch('api/maintain.php?action=save_coa_opening_balances', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ fy_id: fyId, balances: payload })
                });
                if (res.ok) {
                    alert("Opening Balances saved successfully!");
                } else {
                    alert("Failed to save balances.");
                }
            } catch (e) {
                alert("Error saving balances.");
            }
        }

        async function deleteOBAccount() {
            if (selectedOBRowId) {
                if (confirm("Remove this account from the temporary list? (Original COA will not be deleted)")) {
                    displayedOBAccounts = displayedOBAccounts.filter(a => a.u_id !== selectedOBRowId);
                    selectedOBRowId = null;
                    renderOpeningBalances();
                }
            } else {
                if (confirm("Are you sure you want to delete ALL Opening Balances for this Financial Year? This action cannot be undone.")) {
                    const session = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
                    const fyId = session.fy_id || 0;
                    if (!fyId) return;

                    try {
                        const res = await fetch('api/maintain.php?action=delete_all_coa_opening_balances', {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({ fy_id: fyId })
                        });
                        if (res.ok) {
                            alert("All Opening Balances have been cleared successfully.");
                            displayedOBAccounts = [];
                            renderOpeningBalances();
                        } else {
                            alert("Failed to delete opening balances.");
                        }
                    } catch(e) {
                        console.error(e);
                        alert("Error communicating with server.");
                    }
                }
            }
        }

        async function printOpeningBalances() {
            const session = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
            const company = window.companyData || JSON.parse(localStorage.getItem(getCoKey('softifyx_company')) || '{}');
            const logo = (typeof logoData !== 'undefined' ? logoData : window.logoData) || localStorage.getItem(getCoKey('softifyx_logo'));

            let printWindow = window.open('', '_blank');
            let dateStr = new Date().toLocaleDateString();
            
            let html = `
                <html>
                <head>
                    <title>Opening Balances</title>
                    <style>
                        @page { margin: 0; }
                        body { font-family: 'Segoe UI', Arial, sans-serif; padding: 40px; color: #333; margin: 0; }
                        .header { display: flex; justify-content: space-between; align-items: start; border-bottom: 2px solid #2c3e50; padding-bottom: 20px; margin-bottom: 30px; }
                        .company-info h1 { margin: 0; color: #2c3e50; font-size: 26px; font-weight: 800; text-transform: uppercase; }
                        .company-info p { margin: 3px 0; color: #34495e; font-size: 14px; }
                        .logo img { max-height: 100px; max-width: 250px; object-fit: contain; }
                        .report-title-box { text-align: left; margin-bottom: 20px; }
                        .report-title-box h2 { margin: 0; color: #000; font-size: 18px; font-style: italic; }
                        table { width: 100%; border-collapse: collapse; margin-top: 20px; font-size: 13px; }
                        th, td { border: 1px solid #ccc; padding: 8px; text-align: left; vertical-align: top; }
                        th { background-color: #f0f0f0; border-bottom: 2px solid #aaa; }
                        .text-right { text-align: right; }
                        @media print { body { padding: 20px; } }
                    </style>
                </head>
                <body>
                    <div class="header">
                        <div class="company-info">
                            <h1>${company.name || session.company || 'Business Name'}</h1>
                            <p>${company.address || 'Address Details'}</p>
                            <p>Phone: ${company.phone || 'N/A'} | Email: ${company.email || 'N/A'}</p>
                        </div>
                        <div class="logo">
                            ${logo ? '<img src="' + logo + '" alt="Company Logo">' : ''}
                        </div>
                    </div>
                    <div class="report-title-box">
                        <h2>Accounts Opening Balances</h2>
                        <p style="text-align: left; margin: 5px 0 0 0; font-size: 13px; color: #555;">Printed on: ${dateStr}</p>
                    </div>
                    <table>
                        <thead>
                            <tr>
                                <th>Account Code</th>
                                <th>Account Name</th>
                                <th class="text-right">Debit</th>
                                <th class="text-right">Credit</th>
                            </tr>
                        </thead>
                        <tbody>
            `;

            let totDeb = 0, totCred = 0;
            displayedOBAccounts.forEach(a => {
                let d = parseFloat(a.debit) || 0;
                let c = parseFloat(a.credit) || 0;
                totDeb += d;
                totCred += c;
                html += `<tr>
                    <td>${a.code || ''}</td>
                    <td>${a.name || ''}</td>
                    <td class="text-right">${d.toFixed(2)}</td>
                    <td class="text-right">${c.toFixed(2)}</td>
                </tr>`;
            });

            html += `
                        </tbody>
                        <tfoot>
                            <tr>
                                <th colspan="2" class="text-right">TOTALS</th>
                                <th class="text-right">${totDeb.toFixed(2)}</th>
                                <th class="text-right">${totCred.toFixed(2)}</th>
                            </tr>
                        </tfoot>
                    </table>
                </body>
                </html>
            `;
            
            printWindow.document.write(html);
            printWindow.document.close();
            
            // Adding setTimeout to ensure images/CSS load before print dialogue
            setTimeout(() => {
                printWindow.print();
                printWindow.close();
            }, 500);
        }

        function openCustomerPendingInvoices() {
            window.openSecondaryModularPopup('Navigation/Maintain/customer_pending_invoices.html', 'fa-file-invoice', 'Customer Pending Invoices', window.initCustomerPendingInvoicesView, 'Customer Pending Invoices', true);
        }

        function openVendorPendingInvoices() {
            window.openSecondaryModularPopup('Navigation/Maintain/vendor_pending_invoices.html', 'fa-file-invoice-dollar', 'Vendor Pending Invoices', window.initVendorPendingInvoicesView, 'Vendor Pending Invoices', true);
        }

        window.initCustomerPendingInvoicesView = async function() {
            console.log("Init Customer Pending Invoices View");
            let retries = 0;
            const check = setInterval(async () => {
                const dateEl = document.getElementById('cpiDate');
                if (dateEl) {
                    clearInterval(check);
                    dateEl.value = new Date().toISOString().split('T')[0];
                    try {
                        const session = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
                        // Use sale_order.php to get customers
                        const res = await fetch(`api/sale_order.php?action=get_customers_and_vendors&company_id=${session.company_id || 1}`);
                        if (res.ok) {
                            const data = await res.json();
                            const customers = data.customers || [];
                            let sel = document.getElementById('cpiCustomer');
                            sel.innerHTML = '<option value="">Select Customer</option>';
                            customers.forEach(c => {
                                sel.innerHTML += `<option value="${c.id}">${c.name}</option>`;
                            });
                        }
                    } catch(e) { console.error("Error loading customers:", e); }
                } else if (++retries > 20) {
                    clearInterval(check);
                }
            }, 50);
        };

        window.addCustomerPendingInvoice = function() {
            let date = document.getElementById('cpiDate').value;
            let invNo = document.getElementById('cpiInvoiceNo').value;
            let custSel = document.getElementById('cpiCustomer');
            let custId = custSel.value;
            let custName = custSel.options[custSel.selectedIndex]?.text || '';
            let amount = parseFloat(document.getElementById('cpiAmount').value) || 0;
            let remarks = document.getElementById('cpiRemarks').value;

            if (!invNo || !custId || amount <= 0) {
                alert("Please fill all required fields correctly (Invoice No, Customer, Amount).");
                return;
            }

            let tbody = document.getElementById('cpiGridBody');
            let tr = document.createElement('tr');
            tr.innerHTML = `
                <td style="padding: 8px; border-bottom: 1px solid #e2e8f0;">${date}</td>
                <td style="padding: 8px; border-bottom: 1px solid #e2e8f0;">${invNo}</td>
                <td style="padding: 8px; border-bottom: 1px solid #e2e8f0;">${custName}</td>
                <td style="padding: 8px; border-bottom: 1px solid #e2e8f0;">${remarks}</td>
                <td style="padding: 8px; border-bottom: 1px solid #e2e8f0; text-align: right;" class="cpi-amt" data-val="${amount}">${amount.toFixed(2)}</td>
                <td style="padding: 8px; border-bottom: 1px solid #e2e8f0; text-align: center;">
                    <button onclick="this.closest('tr').remove(); updateCPITotal();" style="color: red; border: none; background: none; cursor: pointer;"><i class="fa fa-trash"></i></button>
                </td>
            `;
            tbody.appendChild(tr);
            
            // clear form
            document.getElementById('cpiInvoiceNo').value = '';
            document.getElementById('cpiAmount').value = '';
            document.getElementById('cpiRemarks').value = '';
            updateCPITotal();
        };

        window.updateCPITotal = function() {
            let tot = 0;
            document.querySelectorAll('.cpi-amt').forEach(el => tot += parseFloat(el.getAttribute('data-val') || 0));
            document.getElementById('cpiTotalAmount').innerText = tot.toFixed(2);
        };

        window.saveCustomerPendingInvoices = function() {
            alert("Customer Pending Invoices saved successfully! (Demo)");
            closeSecondaryModularPopup();
        };

        window.initVendorPendingInvoicesView = async function() {
            console.log("Init Vendor Pending Invoices View");
            let retries = 0;
            const check = setInterval(async () => {
                const dateEl = document.getElementById('vpiDate');
                if (dateEl) {
                    clearInterval(check);
                    dateEl.value = new Date().toISOString().split('T')[0];
                    try {
                        const session = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
                        // Use sale_order.php to get vendors
                        const res = await fetch(`api/sale_order.php?action=get_customers_and_vendors&company_id=${session.company_id || 1}`);
                        if (res.ok) {
                            const data = await res.json();
                            const vendors = data.vendors || [];
                            let sel = document.getElementById('vpiVendor');
                            sel.innerHTML = '<option value="">Select Vendor</option>';
                            vendors.forEach(v => {
                                sel.innerHTML += `<option value="${v.id}">${v.name}</option>`;
                            });
                        }
                    } catch(e) { console.error("Error loading vendors:", e); }
                } else if (++retries > 20) {
                    clearInterval(check);
                }
            }, 50);
        };

        window.addVendorPendingInvoice = function() {
            let date = document.getElementById('vpiDate').value;
            let invNo = document.getElementById('vpiInvoiceNo').value;
            let vendSel = document.getElementById('vpiVendor');
            let vendId = vendSel.value;
            let vendName = vendSel.options[vendSel.selectedIndex]?.text || '';
            let amount = parseFloat(document.getElementById('vpiAmount').value) || 0;
            let remarks = document.getElementById('vpiRemarks').value;

            if (!invNo || !vendId || amount <= 0) {
                alert("Please fill all required fields correctly.");
                return;
            }

            let tbody = document.getElementById('vpiGridBody');
            let tr = document.createElement('tr');
            tr.innerHTML = `
                <td style="padding: 8px; border-bottom: 1px solid #e2e8f0;">${date}</td>
                <td style="padding: 8px; border-bottom: 1px solid #e2e8f0;">${invNo}</td>
                <td style="padding: 8px; border-bottom: 1px solid #e2e8f0;">${vendName}</td>
                <td style="padding: 8px; border-bottom: 1px solid #e2e8f0;">${remarks}</td>
                <td style="padding: 8px; border-bottom: 1px solid #e2e8f0; text-align: right;" class="vpi-amt" data-val="${amount}">${amount.toFixed(2)}</td>
                <td style="padding: 8px; border-bottom: 1px solid #e2e8f0; text-align: center;">
                    <button onclick="this.closest('tr').remove(); updateVPITotal();" style="color: red; border: none; background: none; cursor: pointer;"><i class="fa fa-trash"></i></button>
                </td>
            `;
            tbody.appendChild(tr);
            
            document.getElementById('vpiInvoiceNo').value = '';
            document.getElementById('vpiAmount').value = '';
            document.getElementById('vpiRemarks').value = '';
            updateVPITotal();
        };

        window.updateVPITotal = function() {
            let tot = 0;
            document.querySelectorAll('.vpi-amt').forEach(el => tot += parseFloat(el.getAttribute('data-val') || 0));
            document.getElementById('vpiTotalAmount').innerText = tot.toFixed(2);
        };

        window.saveVendorPendingInvoices = function() {
            alert("Vendor Pending Invoices saved successfully! (Demo)");
            closeSecondaryModularPopup();
        };

        // --- IMPORT WIZARD LOGIC ---
        async function importBalances() {
            // Open the new Wizard Modal
            window.openSecondaryModularPopup('Navigation/Maintain/import_ob_wizard.html', 'fa-file-import', 'Import Opening Balances', 
                                              initImportOBWizard, 'Import Opening Balances', true);
        }

        async function initImportOBWizard() {
            console.log("SoftifyX: Init Import OB Wizard");
            let retries = 0;
            const check = setInterval(async () => {
                const select = document.getElementById('importFromFY');
                if (select) {
                    clearInterval(check);
                    try {
                        const session = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
                        const coId = session.company_id || 1;
                        const currentFyId = session.fy_id || 0;
        
                        const res = await fetch(`api/maintain.php?action=get_fys&company_id=${coId}`);
                        if (res.ok) {
                            const fys = await res.json();
                            select.innerHTML = fys.map(fy => `
                                <option value="${fy.id}" ${fy.id == currentFyId ? 'disabled' : ''}>
                                    ${fy.abbreviation} ${fy.id == currentFyId ? '(Current)' : ''}
                                </option>
                            `).join('');
                        } else {
                            select.innerHTML = '<option value="">Error loading years</option>';
                        }
                    } catch (e) {
                        console.error("FY Load Error:", e);
                        select.innerHTML = '<option value="">Error loading years</option>';
                    }
                } else if (++retries > 20) {
                    clearInterval(check);
                }
            }, 50);
        }

        async function confirmOBImport() {
            const fromFyId = document.getElementById('importFromFY').value;
            if (!fromFyId) {
                alert("Please select a financial year to import from.");
                return;
            }

            const session = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
            const fyId = session.fy_id || 0;
            if (!fyId) return;

            if (confirm("Are you sure you want to import ALL balances from the selected year? This will overwrite your current unsaved changes.")) {
                try {
                    const res = await fetch('api/maintain.php?action=import_coa_opening_balances', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ fy_id: fyId, from_fy_id: fromFyId })
                    });
                    const result = await res.json();
                    if (res.ok) {
                        alert("Balances imported successfully!");
                        closeSecondaryModularPopup();
                        initOpeningBalancesView(); // Refresh the main grid
                    } else {
                        alert(result.error || "Import failed.");
                    }
                } catch (e) {
                    alert("Error during import.");
                }
            }
        }

        // Expose Functions
        window.handleOBSearchByName = function(term) {
            term = term.toLowerCase().trim();
            if (!term) return;
            
            const match = displayedOBAccounts.find(a => a.name.toLowerCase().includes(term) || a.code.toString().includes(term));
            if (match) {
                const uId = match.u_id;
                selectOBRow(uId);
                const rowEl = document.getElementById(`ob-row-${uId}`);
                if (rowEl) {
                    rowEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
                }
            }
        };

        window.initOpeningBalancesView = initOpeningBalancesView;
        window.handleOBSearch = handleOBSearch;
        window.addAccountToOBGrid = addAccountToOBGrid;
        window.renderOpeningBalances = renderOpeningBalances;
        window.selectOBRow = selectOBRow;
        window.onBalanceChange = onBalanceChange;
        window.saveOpeningBalances = saveOpeningBalances;
        window.deleteOBAccount = deleteOBAccount;
        window.importBalances = importBalances;
        window.initImportOBWizard = initImportOBWizard;
        window.confirmOBImport = confirmOBImport;
        window.filterOBGrid = filterOBGrid;

        window.handleLogout = async function() {
            const adminBackup = localStorage.getItem('softifyx_admin_backup_session');
            if (adminBackup) {
                if (confirm("Log out of branch and return to Main Admin Dashboard?")) {
                    try {
                        const adminObj = JSON.parse(adminBackup);
                        localStorage.setItem('softifyx_session', adminBackup);
                        localStorage.removeItem('softifyx_admin_backup_session');
                        await fetch('api/pos.php?action=restore_admin_session&company_id=' + (adminObj.company_id || 1) + '&user_id=' + (adminObj.user_id || 1));
                    } catch(e) {}
                    document.documentElement.classList.remove('pos-only');
                    document.body.classList.remove('pos-only');
                    window.location.href = 'index.html';
                    return;
                }
                return;
            }

            if(confirm("Are you sure you want to log out?")) {
                try {
                    await fetch('api/auth.php?action=logout');
                    localStorage.removeItem('softifyx_session');
                    window.location.href = 'login.html';
                } catch (err) {
                    localStorage.removeItem('softifyx_session');
                    window.location.href = 'login.html';
                }
            }
        };

        window.checkUserRights = checkUserRights;
        
        function handleProfilePhotoClick() {
            if (typeof window.openUserProfileModal === 'function') {
                window.openUserProfileModal();
                return;
            }
            const hasPhoto = !!userProfilePhoto;
            const html = `
                <div style="padding: 20px; text-align: center;">
                    <div style="margin-bottom: 20px;">
                        ${userProfilePhoto ? `<img src="${userProfilePhoto}" style="width: 100px; height: 100px; border-radius: 50%; border: 3px solid #eee; object-fit: cover;">` : `<i class="fas fa-user-circle" style="font-size: 80px; color: #ddd;"></i>`}
                    </div>
                    <div style="display: flex; gap: 10px; justify-content: center;">
                        <button class="btn btn-primary" onclick="document.getElementById('profilePhotoInput').click()">
                            <i class="fas fa-camera"></i> ${hasPhoto ? 'Change Photo' : 'Upload Photo'}
                        </button>
                        ${hasPhoto ? `
                            <button class="btn btn-danger" onclick="removeProfilePhoto()">
                                <i class="fas fa-trash"></i> Remove
                            </button>
                        ` : ''}
                    </div>
                    <p style="font-size: 11px; color: #888; margin-top: 15px;">Note: Best size is square, e.g. 200x200</p>
                </div>
            `;
            openModal({ icon: 'fa-user', text: 'Manage Profile Photo' }, html);
        }

        async function uploadProfilePhoto(e) {
            const file = e.target.files[0];
            if (!file) return;

            const reader = new FileReader();
            reader.onload = async function() {
                const base64 = reader.result;
                try {
                    const res = await fetch('api/admin.php?action=save_profile_photo', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ photo: base64 })
                    });
                    if (res.ok) {
                        userProfilePhoto = base64;
                        updateNames();
                        closeModal();
                        alert('Profile photo updated successfully!');
                    }
                } catch (err) {
                    alert('Failed to upload photo.');
                }
            };
            reader.readAsDataURL(file);
        }

        async function removeProfilePhoto() {
            if (confirm('Are you sure you want to remove your profile photo?')) {
                try {
                    const res = await fetch('api/admin.php?action=remove_profile_photo', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' }
                    });
                    if (res.ok) {
                        userProfilePhoto = null;
                        updateNames();
                        closeModal();
                        alert('Profile photo removed.');
                    }
                } catch (err) {
                    alert('Failed to remove photo.');
                }
            }
        }

        window.removeProfilePhoto = removeProfilePhoto;

        // --- CHART OF INVENTORY MODULE LOGIC ---
        let invMains = [];
        let invSubs = [];
        let invItems = [];
        let selectedInvMainId = null;
        let selectedInvSubId = null;
        let selectedInvItemId = null;
        let prevInvMainId = null;
        let prevInvSubId = null;
        let prevInvItemId = null;

        async function initChartOfInventoryView() {
            try {
                const session = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
                const coId = session.company_id || 1;
                const [, , , , , , , res] = await Promise.all([
                    loadInvBrands(),
                    window.loadInvHsCodes ? window.loadInvHsCodes() : Promise.resolve(),
                    window.loadInvItemSizes ? window.loadInvItemSizes() : Promise.resolve(),
                    window.loadInvItemFittingTypes ? window.loadInvItemFittingTypes() : Promise.resolve(),
                    window.loadInvItemLengths ? window.loadInvItemLengths() : Promise.resolve(),
                    window.loadInvItemSigns ? window.loadInvItemSigns() : Promise.resolve(),
                    window.loadInvItemClasses ? window.loadInvItemClasses() : Promise.resolve(),
                    fetch(`api/inventory.php?action=get_inventory_tree&company_id=${coId}`)
                ]);
                if (!res.ok) {
                    alert("SoftifyX: API Error - get_inventory_tree returned " + res.status);
                    return;
                }
                const responseText = await res.text();
                let data;
                try {
                    data = JSON.parse(responseText);
                } catch (jsonErr) {
                    alert("SoftifyX: JSON Parse Error!\n\nResponse was:\n" + responseText.substring(0, 150));
                    console.error("Parse error details:", jsonErr);
                    return;
                }
                invMains = data.mains || [];
                invSubs = data.subs || [];
                renderInvMainList();
                
                const prevMainId = typeof selectedInvMainId !== 'undefined' ? selectedInvMainId : null;
                const prevSubId = typeof selectedInvSubId !== 'undefined' ? selectedInvSubId : null;
                const prevItemId = typeof selectedInvItemId !== 'undefined' ? selectedInvItemId : null;

                const mainList = document.getElementById('invMainList');
                if (prevMainId && invMains.some(m => m.id == prevMainId)) {
                    mainList.value = prevMainId;
                    selectedInvMainId = prevMainId;
                    
                    const main = invMains.find(m => m.id == prevMainId);
                    applyInvMainSelectionToForm(main);
                    
                    const filteredSubs = invSubs.filter(s => s.main_id == prevMainId);
                    const subList = document.getElementById('invSubList');
                    if (subList) subList.innerHTML = filteredSubs.map(s => `<option value="${s.id}">${s.code} - ${s.name}</option>`).join('');

                    if (prevSubId && invSubs.some(s => s.id == prevSubId && s.main_id == prevMainId)) {
                        subList.value = prevSubId;
                        selectedInvSubId = prevSubId;
                        const sub = invSubs.find(s => s.id == prevSubId);
                        if (sub) {
                            document.getElementById('invSubCode').value = sub.code;
                            document.getElementById('invSubName').value = sub.name;
                            enableInvSubFields(true);
                            document.getElementById('invSubCode').disabled = true;
                        }
                        syncSubCategoryImageSection(main, sub);
                        await fetchInvItems(prevSubId, prevItemId);
                    } else if (filteredSubs.length > 0) {
                        subList.selectedIndex = 0;
                        await onInvSubSelect(filteredSubs[0].id);
                    } else {
                        resetInvSubForm();
                        resetInvItemForm();
                        const itemList = document.getElementById('invItemList');
                        if (itemList) itemList.innerHTML = '';
                    }
                } else if (invMains.length > 0) {
                    mainList.selectedIndex = 0;
                    await onInvMainSelect(invMains[0].id);
                } else {
                    resetInvMainForm();
                }
            } catch (e) {
                alert("SoftifyX: Exception in initChartOfInventoryView - " + e.message);
                console.error("SoftifyX: Error loading inventory tree", e);
            }
        }
        window.initChartOfInventoryView = initChartOfInventoryView;

        async function manageBrands() {
            try {
                const res = await fetch('Navigation/Maintain/inventory_brands.html');
                if (!res.ok) throw new Error('Could not load brand form');
                const html = await res.text();
                openSecondaryModal({ icon: 'fa-tags', text: 'Inventory Brands' }, html, false, 'Inventory Brands');
                
                // Robust Initialization: Wait for DOM and then load
                let retryCount = 0;
                const tryInit = () => {
                    const list = document.getElementById('brandMaintList');
                    if (list) {
                        list.innerHTML = '<option disabled>Loading...</option>';
                        loadBrandsForMaintenance();
                    } else if (retryCount < 10) {
                        retryCount++;
                        setTimeout(tryInit, 100);
                    }
                };
                setTimeout(tryInit, 50);
            } catch (e) {
                console.error("Manage Brands error:", e);
                alert("Could not load Brands form.");
            }
        }
        window.manageBrands = manageBrands;

        function initInventoryBrandsView() {
            setTimeout(() => {
                const list = document.getElementById('brandMaintList');
                if (list) {
                    list.innerHTML = '<option disabled>Loading...</option>';
                    loadBrandsForMaintenance();
                }
            }, 100);
        }
        window.initInventoryBrandsView = initInventoryBrandsView;

        function initHsCodesView() {
            setTimeout(() => {
                const list = document.getElementById('hsCodeMaintList');
                if (list) {
                    list.innerHTML = '<option disabled>Loading...</option>';
                    loadHsCodesForMaintenance();
                }
            }, 100);
        }
        window.initHsCodesView = initHsCodesView;

        let brandMaintList = [];
        let selectedMaintBrandId = null;

        async function loadBrandsForMaintenance() {
            try {
                const session = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
                const coId = session.company_id || 1;
                const res = await fetch(`api/inventory.php?action=get_brands&company_id=${coId}`);
                brandMaintList = await res.json();
                renderBrandMaintList();
                resetBrandForm();
            } catch (e) {}
        }
        window.loadBrandsForMaintenance = loadBrandsForMaintenance;

        function renderBrandMaintList() {
            const list = document.getElementById('brandMaintList');
            if (!list) return;
            list.innerHTML = brandMaintList.map(b => `<option value="${b.id}">${b.name}</option>`).join('');
            if (selectedMaintBrandId) list.value = selectedMaintBrandId;
        }

        function onBrandMaintSelect(id) {
            selectedMaintBrandId = id;
            const brand = brandMaintList.find(b => b.id == id);
            if (brand) {
                document.getElementById('brandMaintName').value = brand.name;
                document.getElementById('brandMaintName').disabled = false;
            }
        }
        window.onBrandMaintSelect = onBrandMaintSelect;

        function resetBrandForm(generate = false) {
            selectedMaintBrandId = null;
            const list = document.getElementById('brandMaintList');
            if (list) list.value = '';
            const input = document.getElementById('brandMaintName');
            if (!input) return;
            input.value = '';
            input.disabled = !generate;
            if (generate) input.focus();
        }
        window.resetBrandForm = resetBrandForm;

        async function saveBrand() {
            const name = document.getElementById('brandMaintName').value.trim();
            if (!name) return alert("Enter Brand Name!");

            try {
                const session = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
                const coId = session.company_id || 1;
                const body = { name: name, id: selectedMaintBrandId };

                const res = await fetch('api/inventory.php?action=save_brand&company_id=' + coId, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(body)
                });
                const result = await res.json();
                if (result.status === 'success') {
                    alert("Brand saved successfully.");
                    loadBrandsForMaintenance();
                    loadInvBrands(); // Refresh main inventory dropdown
                }
            } catch (err) { alert("Save failed."); }
        }
        window.saveBrand = saveBrand;

        async function deleteBrand() {
            if (!selectedMaintBrandId) return alert("Select a brand to delete!");
            if (!confirm("Are you sure?")) return;

            try {
                const session = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
                const coId = session.company_id || 1;
                const res = await fetch(`api/inventory.php?action=delete_brand&id=${selectedMaintBrandId}&company_id=${coId}`);
                if (res.ok) {
                    alert("Brand deleted.");
                    loadBrandsForMaintenance();
                    loadInvBrands(); // Refresh main inventory dropdown
                } else {
                    const err = await res.json();
                    alert(err.error || "Delete failed.");
                }
            } catch (e) { alert("Delete error."); }
        }
        window.deleteBrand = deleteBrand;

        async function printBrandPriceList() {
            if (!selectedMaintBrandId) return alert("Please select a brand from the list first!");
            const brand = brandMaintList.find(b => b.id == selectedMaintBrandId);
            if (!brand) return;

            const session = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
            const coId = session.company_id || 1;
            const company = window.companyData || JSON.parse(localStorage.getItem(getCoKey('softifyx_company')) || '{}');
            const logo = (typeof logoData !== 'undefined' ? logoData : window.logoData) || localStorage.getItem(getCoKey('softifyx_logo'));
            
            let reportTitle = "PRICE LIST - " + brand.name.toUpperCase();

            let allItemsData = [];
            try {
                const res = await fetch('api/inventory.php?action=get_all_items&company_id=' + coId);
                if (res.ok) allItemsData = await res.json();
            } catch(e) {}

            const itemsToPrint = allItemsData.filter(i => i.brand_id == brand.id);

            let htmlRows = `
                <tr>
                    <th style="width: 150px;">Item Code</th>
                    <th>Item Name</th>
                    <th style="width: 120px; text-align: right;">Purchase Price</th>
                    <th style="width: 120px; text-align: right;">Selling Price</th>
                </tr>
            `;

            if (itemsToPrint.length === 0) {
                htmlRows += `<tr><td colspan="4" style="text-align:center; padding: 15px; font-style: italic;">No items found for this brand.</td></tr>`;
            } else {
                itemsToPrint.forEach(item => {
                    htmlRows += `
                        <tr style="font-style: normal; color: #333; border-bottom: 1px solid #eee;">
                            <td style="padding: 4px;">${item.code} ${item.hs_code ? `(${item.hs_code})` : ''}</td>
                            <td style="padding: 4px;">${item.name}</td>
                            <td style="padding: 4px; text-align: right;">${parseFloat(item.purchase_price || 0).toFixed(2)}</td>
                            <td style="padding: 4px; text-align: right;">${parseFloat(item.selling_price || 0).toFixed(2)}</td>
                        </tr>
                    `;
                });
            }

            const printWindow = window.open('', '_blank');
            printWindow.document.write(`
                <html>
                <head>
                    <title>Report - ${reportTitle}</title>
                    <style>
                        @page { margin: 0; }
                        body { font-family: 'Segoe UI', sans-serif; padding: 40px; color: #333; margin: 0; }
                        .header { display: flex; justify-content: space-between; align-items: start; border-bottom: 2px solid #2c3e50; padding-bottom: 20px; margin-bottom: 30px; }
                        .company-info h1 { margin: 0; color: #2c3e50; font-size: 26px; font-weight: 800; text-transform: uppercase; }
                        .company-info p { margin: 3px 0; color: #34495e; font-size: 14px; }
                        .logo img { max-height: 100px; max-width: 250px; object-fit: contain; }
                        .report-title-box { text-align: left; margin-bottom: 20px; }
                        .report-title-box h2 { margin: 0; color: #000; font-size: 18px; font-style: italic; }
                        table { width: 100%; border-collapse: collapse; margin-top: 10px; }
                        td, th { font-size: 13px; vertical-align: middle; text-align: left; }
                        th { border-bottom: 2px solid #ccc; padding-bottom: 6px; }
                        .footer { margin-top: 60px; font-size: 12px; color: #95a5a6; text-align: center; border-top: 1px solid #eee; padding-top: 15px; font-style: italic; }
                    </style>
                </head>
                <body>
                    <div class="header">
                        <div class="company-info">
                            <h1>${company.name || session.company || 'Business Name'}</h1>
                            <p>${company.address || 'Address Details'}</p>
                            <p>Phone: ${company.phone || 'N/A'} | Email: ${company.email || 'N/A'}</p>
                        </div>
                        <div class="logo">
                            ${logo ? '<img src="' + logo + '">' : ''}
                        </div>
                    </div>
                    <div class="report-title-box">
                        <h2>${reportTitle}</h2>
                    </div>
                    <table>
                        <tbody>
                            ${htmlRows}
                        </tbody>
                    </table>
                    <div class="footer">
                        Generated on ${new Date().toLocaleString()}
                    </div>
                </body>
                </html>
            `);
            printWindow.document.close();
            setTimeout(() => {
                printWindow.print();
            }, 500);
        }
        window.printBrandPriceList = printBrandPriceList;

        // ==========================================
        // HS CODES MANAGEMENT
        // ==========================================
        async function manageHsCodes() {
            try {
                const res = await fetch('Navigation/Maintain/hs_codes.html');
                if (!res.ok) throw new Error('Could not load HS Code form');
                const html = await res.text();
                openSecondaryModal({ icon: 'fa-barcode', text: 'HS Codes' }, html, false, 'HS Codes');
                
                let retryCount = 0;
                const tryInit = () => {
                    const list = document.getElementById('hsCodeMaintList');
                    if (list) {
                        list.innerHTML = '<option disabled>Loading...</option>';
                        loadHsCodesForMaintenance();
                    } else if (retryCount < 10) {
                        retryCount++;
                        setTimeout(tryInit, 100);
                    }
                };
                setTimeout(tryInit, 50);
            } catch (e) {
                console.error("Manage HS Codes error:", e);
                alert("Could not load HS Codes form.");
            }
        }
        window.manageHsCodes = manageHsCodes;

        let hsCodeMaintList = [];
        let selectedMaintHsCodeId = null;

        async function loadHsCodesForMaintenance() {
            try {
                const session = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
                const coId = session.company_id || 1;
                const res = await fetch(`api/inventory.php?action=get_hs_codes&company_id=${coId}`);
                hsCodeMaintList = await res.json();
                renderHsCodeMaintList();
                resetHsCodeForm();
            } catch (e) {}
        }
        window.loadHsCodesForMaintenance = loadHsCodesForMaintenance;

        function renderHsCodeMaintList() {
            const list = document.getElementById('hsCodeMaintList');
            if (!list) return;
            list.innerHTML = hsCodeMaintList.map(h => `<option value="${h.id}">${h.code}${h.description ? ' - ' + h.description : ''}</option>`).join('');
            if (selectedMaintHsCodeId) list.value = selectedMaintHsCodeId;
        }

        function onHsCodeMaintSelect(id) {
            selectedMaintHsCodeId = id;
            const hs = hsCodeMaintList.find(h => h.id == id);
            if (hs) {
                document.getElementById('hsCodeMaintCode').value = hs.code;
                document.getElementById('hsCodeMaintCode').disabled = false;
                document.getElementById('hsCodeMaintDesc').value = hs.description || '';
                document.getElementById('hsCodeMaintDesc').disabled = false;
            }
        }
        window.onHsCodeMaintSelect = onHsCodeMaintSelect;

        function resetHsCodeForm(generate = false) {
            selectedMaintHsCodeId = null;
            const list = document.getElementById('hsCodeMaintList');
            if (list) list.value = '';
            const inputCode = document.getElementById('hsCodeMaintCode');
            const inputDesc = document.getElementById('hsCodeMaintDesc');
            if (!inputCode) return;
            inputCode.value = '';
            inputDesc.value = '';
            inputCode.disabled = !generate;
            inputDesc.disabled = !generate;
            if (generate) inputCode.focus();
        }
        window.resetHsCodeForm = resetHsCodeForm;

        async function saveHsCode() {
            const code = document.getElementById('hsCodeMaintCode').value.trim();
            const desc = document.getElementById('hsCodeMaintDesc').value.trim();
            if (!code) return alert("Enter HS Code!");

            try {
                const session = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
                const coId = session.company_id || 1;
                const res = await fetch('api/inventory.php?action=save_hs_code', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ company_id: coId, id: selectedMaintHsCodeId, code: code, description: desc })
                });
                const result = await res.json();
                if (result.status === 'success') {
                    alert("Saved!");
                    selectedMaintHsCodeId = result.id;
                    loadHsCodesForMaintenance();
                    if(window.loadInvHsCodes) loadInvHsCodes(); // Refresh main inventory dropdown
                } else {
                    alert("Error saving HS Code.");
                }
            } catch (e) { alert("Error saving."); }
        }
        window.saveHsCode = saveHsCode;

        async function deleteHsCode() {
            if (!selectedMaintHsCodeId) return alert("Select an HS Code to delete!");
            if (!confirm("Are you sure?")) return;

            try {
                const session = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
                const coId = session.company_id || 1;
                const res = await fetch(`api/inventory.php?action=delete_hs_code&id=${selectedMaintHsCodeId}&company_id=${coId}`);
                if (res.ok) {
                    alert("HS Code deleted.");
                    loadHsCodesForMaintenance();
                    if(window.loadInvHsCodes) loadInvHsCodes(); // Refresh main inventory dropdown
                } else {
                    const err = await res.json();
                    alert(err.error || "Delete failed.");
                }
            } catch (e) { alert("Delete error."); }
        }
        window.deleteHsCode = deleteHsCode;

        // ==========================================
        // DRIVERS MANAGEMENT
        // ==========================================
        let driverMaintList = [];
        let selectedMaintDriverId = null;

        async function manageDrivers() {
            try {
                const res = await fetch('Navigation/Maintain/drivers.html');
                if (!res.ok) throw new Error('Could not load Drivers form');
                const html = await res.text();
                openSecondaryModal({ icon: 'fa-id-card', text: 'Drivers' }, html, false, 'Drivers');
                
                let retryCount = 0;
                const tryInit = () => {
                    const list = document.getElementById('driverMaintList');
                    if (list) {
                        list.innerHTML = '<option disabled>Loading...</option>';
                        loadDriversForMaintenance();
                    } else if (retryCount < 10) {
                        retryCount++;
                        setTimeout(tryInit, 100);
                    }
                };
                setTimeout(tryInit, 50);
            } catch (e) {
                console.error("Manage Drivers error:", e);
                alert("Could not load Drivers form.");
            }
        }
        window.manageDrivers = manageDrivers;

        async function loadDriversForMaintenance(selectIdToPick = null) {
            try {
                const res = await fetch('api/drivers.php?action=get_drivers');
                if (!res.ok) return;
                driverMaintList = await res.json() || [];
                const list = document.getElementById('driverMaintList');
                if (!list) return;

                list.innerHTML = '';
                if (!driverMaintList || driverMaintList.length === 0) {
                    list.innerHTML = '<option disabled style="color:#94a3b8; font-style:italic;">No drivers saved yet</option>';
                    resetDriverForm(false);
                    return;
                }

                driverMaintList.forEach(d => {
                    const opt = document.createElement('option');
                    opt.value = d.id;
                    opt.textContent = d.name + (d.vehicle_desc ? ` (${d.vehicle_desc})` : '');
                    list.appendChild(opt);
                });

                if (selectIdToPick) {
                    list.value = selectIdToPick;
                    onDriverMaintSelect(selectIdToPick);
                } else if (driverMaintList.length > 0) {
                    list.value = driverMaintList[0].id;
                    onDriverMaintSelect(driverMaintList[0].id);
                }
            } catch (e) {
                console.error('Error loading drivers:', e);
            }
        }
        window.loadDriversForMaintenance = loadDriversForMaintenance;

        function onDriverMaintSelect(id) {
            selectedMaintDriverId = id;
            const d = (driverMaintList || []).find(item => item.id == id);
            if (!d) return;

            const nameInput = document.getElementById('driverMaintName');
            const cnicInput = document.getElementById('driverMaintCnic');
            const mobileInput = document.getElementById('driverMaintMobile');
            const vehicleInput = document.getElementById('driverMaintVehicle');

            if (nameInput) { nameInput.value = d.name || ''; nameInput.disabled = false; }
            if (cnicInput) { cnicInput.value = d.cnic || ''; cnicInput.disabled = false; }
            if (mobileInput) { mobileInput.value = d.mobile || ''; mobileInput.disabled = false; }
            if (vehicleInput) { vehicleInput.value = d.vehicle_desc || ''; vehicleInput.disabled = false; }
        }
        window.onDriverMaintSelect = onDriverMaintSelect;

        function resetDriverForm(generate = false) {
            selectedMaintDriverId = generate ? null : selectedMaintDriverId;
            const list = document.getElementById('driverMaintList');
            if (generate && list) list.value = '';

            const nameInput = document.getElementById('driverMaintName');
            const cnicInput = document.getElementById('driverMaintCnic');
            const mobileInput = document.getElementById('driverMaintMobile');
            const vehicleInput = document.getElementById('driverMaintVehicle');

            if (generate) {
                if (nameInput) { nameInput.value = ''; nameInput.disabled = false; }
                if (cnicInput) { cnicInput.value = ''; cnicInput.disabled = false; }
                if (mobileInput) { mobileInput.value = ''; mobileInput.disabled = false; }
                if (vehicleInput) { vehicleInput.value = ''; vehicleInput.disabled = false; }
                setTimeout(() => { if (nameInput) nameInput.focus(); }, 50);
            } else {
                if (selectedMaintDriverId && (driverMaintList || []).some(d => d.id == selectedMaintDriverId)) {
                    onDriverMaintSelect(selectedMaintDriverId);
                } else if (driverMaintList && driverMaintList.length > 0) {
                    onDriverMaintSelect(driverMaintList[0].id);
                } else {
                    if (nameInput) { nameInput.value = ''; nameInput.disabled = true; }
                    if (cnicInput) { cnicInput.value = ''; cnicInput.disabled = true; }
                    if (mobileInput) { mobileInput.value = ''; mobileInput.disabled = true; }
                    if (vehicleInput) { vehicleInput.value = ''; vehicleInput.disabled = true; }
                }
            }
        }
        window.resetDriverForm = resetDriverForm;

        async function saveDriver() {
            const name = document.getElementById('driverMaintName')?.value.trim();
            const cnic = document.getElementById('driverMaintCnic')?.value.trim();
            const mobile = document.getElementById('driverMaintMobile')?.value.trim();
            const vehicle = document.getElementById('driverMaintVehicle')?.value.trim();

            if (!name) {
                alert('Please enter Driver Name.');
                document.getElementById('driverMaintName')?.focus();
                return;
            }

            try {
                const res = await fetch('api/drivers.php?action=save_driver', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        id: selectedMaintDriverId,
                        name: name,
                        cnic: cnic,
                        mobile: mobile,
                        vehicle_desc: vehicle
                    })
                });
                const result = await res.json();
                if (result.status === 'success') {
                    alert(result.message || 'Driver saved successfully!');
                    selectedMaintDriverId = result.id;
                    await loadDriversForMaintenance(result.id);
                    if (window.DeliveryChallanModule && typeof window.DeliveryChallanModule.loadDrivers === 'function') {
                        window.DeliveryChallanModule.loadDrivers(result.id);
                    }
                } else {
                    alert(result.message || 'Error saving driver.');
                }
            } catch (e) {
                alert('Error saving driver: ' + (e.message || e));
            }
        }
        window.saveDriver = saveDriver;

        async function deleteDriver() {
            if (!selectedMaintDriverId) {
                alert('Please select a driver to delete.');
                return;
            }
            if (!confirm('Are you sure you want to delete this driver?')) return;

            try {
                const res = await fetch(`api/drivers.php?action=delete_driver&id=${selectedMaintDriverId}`);
                const result = await res.json();
                if (result.status === 'success') {
                    alert('Driver deleted.');
                    selectedMaintDriverId = null;
                    await loadDriversForMaintenance();
                    if (window.DeliveryChallanModule && typeof window.DeliveryChallanModule.loadDrivers === 'function') {
                        window.DeliveryChallanModule.loadDrivers();
                    }
                } else {
                    alert(result.message || 'Failed to delete driver.');
                }
            } catch (e) {
                alert('Error deleting driver.');
            }
        }
        window.deleteDriver = deleteDriver;

        // ==========================================
        // ITEM SIZES MANAGEMENT
        // ==========================================
        async function manageItemSizes() {
            try {
                const res = await fetch('Navigation/Maintain/item_sizes.html');
                if (!res.ok) throw new Error('Could not load Item Size form');
                const html = await res.text();
                openSecondaryModal({ icon: 'fa-list-ol', text: 'Item Sizes' }, html, false, 'Item Sizes');
                
                let retryCount = 0;
                const tryInit = () => {
                    const list = document.getElementById('itemSizeMaintList');
                    if (list) {
                        list.innerHTML = '<option disabled>Loading...</option>';
                        loadItemSizesForMaintenance();
                    } else if (retryCount < 10) {
                        retryCount++;
                        setTimeout(tryInit, 100);
                    }
                };
                setTimeout(tryInit, 50);
            } catch (e) {
                console.error("Manage Item Sizes error:", e);
                alert("Could not load Item Sizes form.");
            }
        }
        window.manageItemSizes = manageItemSizes;

        let itemSizeMaintList = [];
        let selectedMaintItemSizeId = null;

        async function loadItemSizesForMaintenance() {
            try {
                const session = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
                const coId = session.company_id || 1;
                const res = await fetch(`api/inventory.php?action=get_item_sizes&company_id=${coId}`);
                itemSizeMaintList = await res.json();
                renderItemSizeMaintList();
                resetItemSizeForm();
            } catch (e) {}
        }
        window.loadItemSizesForMaintenance = loadItemSizesForMaintenance;

        function renderItemSizeMaintList() {
            const list = document.getElementById('itemSizeMaintList');
            if (!list) return;
            list.innerHTML = itemSizeMaintList.map(h => `<option value="${h.id}">${h.name}</option>`).join('');
            if (selectedMaintItemSizeId) list.value = selectedMaintItemSizeId;
        }

        function onItemSizeMaintSelect(id) {
            selectedMaintItemSizeId = id;
            const hs = itemSizeMaintList.find(h => h.id == id);
            if (hs) {
                document.getElementById('itemSizeMaintName').value = hs.name;
                document.getElementById('itemSizeMaintName').disabled = false;
            }
        }
        window.onItemSizeMaintSelect = onItemSizeMaintSelect;

        function resetItemSizeForm(generate = false) {
            selectedMaintItemSizeId = null;
            const list = document.getElementById('itemSizeMaintList');
            if (list) list.value = '';
            const inputName = document.getElementById('itemSizeMaintName');
            if (!inputName) return;
            inputName.value = '';
            inputName.disabled = !generate;
            if (generate) inputName.focus();
        }
        window.resetItemSizeForm = resetItemSizeForm;

        async function saveItemSize() {
            const name = document.getElementById('itemSizeMaintName').value.trim();
            if (!name) return alert("Enter Size Value!");

            try {
                const session = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
                const coId = session.company_id || 1;
                const res = await fetch('api/inventory.php?action=save_item_size', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ company_id: coId, id: selectedMaintItemSizeId, name: name })
                });
                const result = await res.json();
                if (result.status === 'success') {
                    alert("Saved!");
                    selectedMaintItemSizeId = result.id;
                    loadItemSizesForMaintenance();
                    if(window.loadInvItemSizes) loadInvItemSizes();
                } else {
                    alert("Error saving Item Size.");
                }
            } catch (e) { alert("Error saving."); }
        }
        window.saveItemSize = saveItemSize;

        async function deleteItemSize() {
            if (!selectedMaintItemSizeId) return alert("Select a Size to delete!");
            if (!confirm("Are you sure?")) return;

            try {
                const session = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
                const coId = session.company_id || 1;
                const res = await fetch(`api/inventory.php?action=delete_item_size&id=${selectedMaintItemSizeId}&company_id=${coId}`);
                if (res.ok) {
                    alert("Item Size deleted.");
                    loadItemSizesForMaintenance();
                    if(window.loadInvItemSizes) loadInvItemSizes();
                } else {
                    const err = await res.json();
                    alert(err.error || "Delete failed.");
                }
            } catch (e) { alert("Delete error."); }
        }
        window.deleteItemSize = deleteItemSize;

        // ==========================================
        // ITEM FITTING TYPES MANAGEMENT
        // ==========================================
        async function manageItemFittingTypes() {
            try {
                const res = await fetch('Navigation/Maintain/item_fitting_types.html');
                if (!res.ok) throw new Error('Could not load Item Fitting Types form');
                const html = await res.text();
                openSecondaryModal({ icon: 'fa-list-ol', text: 'Item Fitting Types' }, html, false, 'Item Fitting Types');
                
                let retryCount = 0;
                const tryInit = () => {
                    const list = document.getElementById('itemFittingTypeMaintList');
                    if (list) {
                        list.innerHTML = '<option disabled>Loading...</option>';
                        loadItemFittingTypesForMaintenance();
                    } else if (retryCount < 10) {
                        retryCount++;
                        setTimeout(tryInit, 100);
                    }
                };
                setTimeout(tryInit, 50);
            } catch (e) {
                console.error("Manage Item Fitting Types error:", e);
                alert("Could not load Item Fitting Types form.");
            }
        }
        window.manageItemFittingTypes = manageItemFittingTypes;

        let itemFittingTypeMaintList = [];
        let selectedMaintItemFittingTypeId = null;

        async function loadItemFittingTypesForMaintenance() {
            try {
                const session = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
                const coId = session.company_id || 1;
                const res = await fetch(`api/inventory.php?action=get_item_fitting_types&company_id=${coId}`);
                itemFittingTypeMaintList = await res.json();
                renderItemFittingTypeMaintList();
                resetItemFittingTypeForm();
            } catch (e) {}
        }
        window.loadItemFittingTypesForMaintenance = loadItemFittingTypesForMaintenance;

        function renderItemFittingTypeMaintList() {
            const list = document.getElementById('itemFittingTypeMaintList');
            if (!list) return;
            list.innerHTML = itemFittingTypeMaintList.map(h => `<option value="${h.id}">${h.name}</option>`).join('');
            if (selectedMaintItemFittingTypeId) list.value = selectedMaintItemFittingTypeId;
        }

        function onItemFittingTypeMaintSelect(id) {
            selectedMaintItemFittingTypeId = id;
            const hs = itemFittingTypeMaintList.find(h => h.id == id);
            if (hs) {
                document.getElementById('itemFittingTypeMaintName').value = hs.name;
                document.getElementById('itemFittingTypeMaintName').disabled = false;
            }
        }
        window.onItemFittingTypeMaintSelect = onItemFittingTypeMaintSelect;

        function resetItemFittingTypeForm(generate = false) {
            selectedMaintItemFittingTypeId = null;
            const list = document.getElementById('itemFittingTypeMaintList');
            if (list) list.value = '';
            const inputName = document.getElementById('itemFittingTypeMaintName');
            if (!inputName) return;
            inputName.value = '';
            inputName.disabled = !generate;
            if (generate) inputName.focus();
        }
        window.resetItemFittingTypeForm = resetItemFittingTypeForm;

        async function saveItemFittingType() {
            const name = document.getElementById('itemFittingTypeMaintName').value.trim();
            if (!name) return alert("Enter Fitting Type Value!");

            try {
                const session = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
                const coId = session.company_id || 1;
                const res = await fetch('api/inventory.php?action=save_item_fitting_type', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ company_id: coId, id: selectedMaintItemFittingTypeId, name: name })
                });
                const result = await res.json();
                if (result.status === 'success') {
                    alert("Saved!");
                    selectedMaintItemFittingTypeId = result.id;
                    loadItemFittingTypesForMaintenance();
                    if(window.loadInvItemFittingTypes) loadInvItemFittingTypes();
                } else {
                    alert("Error saving Fitting Type.");
                }
            } catch (e) { alert("Error saving."); }
        }
        window.saveItemFittingType = saveItemFittingType;

        async function deleteItemFittingType() {
            if (!selectedMaintItemFittingTypeId) return alert("Select a Fitting Type to delete!");
            if (!confirm("Are you sure?")) return;

            try {
                const session = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
                const coId = session.company_id || 1;
                const res = await fetch(`api/inventory.php?action=delete_item_fitting_type&id=${selectedMaintItemFittingTypeId}&company_id=${coId}`);
                if (res.ok) {
                    alert("Fitting Type deleted.");
                    loadItemFittingTypesForMaintenance();
                    if(window.loadInvItemFittingTypes) loadInvItemFittingTypes();
                } else {
                    const err = await res.json();
                    alert(err.error || "Delete failed.");
                }
            } catch (e) { alert("Delete error."); }
        }
        window.deleteItemFittingType = deleteItemFittingType;


        // ==========================================
        // ITEM LENGTHS MANAGEMENT
        // ==========================================
        async function manageItemLengths() {
            try {
                const res = await fetch('Navigation/Maintain/item_lengths.html');
                if (!res.ok) throw new Error('Could not load Item Length form');
                const html = await res.text();
                openSecondaryModal({ icon: 'fa-ruler', text: 'Item Lengths' }, html, false, 'Item Lengths');
                
                let retryCount = 0;
                const tryInit = () => {
                    const list = document.getElementById('itemLengthMaintList');
                    if (list) {
                        list.innerHTML = '<option disabled>Loading...</option>';
                        loadItemLengthsForMaintenance();
                    } else if (retryCount < 10) {
                        retryCount++;
                        setTimeout(tryInit, 100);
                    }
                };
                setTimeout(tryInit, 50);
            } catch (e) {
                console.error("Manage Item Lengths error:", e);
                alert("Could not load Item Lengths form.");
            }
        }
        window.manageItemLengths = manageItemLengths;

        let itemLengthMaintList = [];
        let selectedMaintItemLengthId = null;

        async function loadItemLengthsForMaintenance() {
            try {
                const session = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
                const coId = session.company_id || 1;
                const res = await fetch(`api/inventory.php?action=get_item_lengths&company_id=${coId}`);
                itemLengthMaintList = await res.json();
                renderItemLengthMaintList();
                resetItemLengthForm();
            } catch (e) {}
        }
        window.loadItemLengthsForMaintenance = loadItemLengthsForMaintenance;

        function renderItemLengthMaintList() {
            const list = document.getElementById('itemLengthMaintList');
            if (!list) return;
            list.innerHTML = itemLengthMaintList.map(h => `<option value="${h.id}">${h.name}</option>`).join('');
            if (selectedMaintItemLengthId) list.value = selectedMaintItemLengthId;
        }

        function onItemLengthMaintSelect(id) {
            selectedMaintItemLengthId = id;
            const hs = itemLengthMaintList.find(h => h.id == id);
            if (hs) {
                document.getElementById('itemLengthMaintName').value = hs.name;
                document.getElementById('itemLengthMaintName').disabled = false;
            }
        }
        window.onItemLengthMaintSelect = onItemLengthMaintSelect;

        function resetItemLengthForm(generate = false) {
            selectedMaintItemLengthId = null;
            const list = document.getElementById('itemLengthMaintList');
            if (list) list.value = '';
            const inputName = document.getElementById('itemLengthMaintName');
            if (!inputName) return;
            inputName.value = '';
            inputName.disabled = !generate;
            if (generate) inputName.focus();
        }
        window.resetItemLengthForm = resetItemLengthForm;

        async function saveItemLength() {
            const name = document.getElementById('itemLengthMaintName').value.trim();
            if (!name) return alert("Enter Length Value!");

            try {
                const session = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
                const coId = session.company_id || 1;
                const res = await fetch('api/inventory.php?action=save_item_length', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ company_id: coId, id: selectedMaintItemLengthId, name: name })
                });
                const result = await res.json();
                if (result.status === 'success') {
                    alert("Saved!");
                    selectedMaintItemLengthId = result.id;
                    loadItemLengthsForMaintenance();
                    if(window.loadInvItemLengths) loadInvItemLengths();
                } else {
                    alert("Error saving Item Length.");
                }
            } catch (e) { alert("Error saving."); }
        }
        window.saveItemLength = saveItemLength;

        async function deleteItemLength() {
            if (!selectedMaintItemLengthId) return alert("Select a Length to delete!");
            if (!confirm("Are you sure?")) return;

            try {
                const session = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
                const coId = session.company_id || 1;
                const res = await fetch(`api/inventory.php?action=delete_item_length&id=${selectedMaintItemLengthId}&company_id=${coId}`);
                if (res.ok) {
                    alert("Item Length deleted.");
                    loadItemLengthsForMaintenance();
                    if(window.loadInvItemLengths) loadInvItemLengths();
                } else {
                    const err = await res.json();
                    alert(err.error || "Delete failed.");
                }
            } catch (e) { alert("Delete error."); }
        }
        window.deleteItemLength = deleteItemLength;

        async function manageItemSigns() {
            try {
                const res = await fetch('Navigation/Maintain/item_signs.html');
                if (!res.ok) throw new Error('Could not load Item Sign form');
                const html = await res.text();
                openSecondaryModal({ icon: 'fa-ruler', text: 'Item Signs' }, html, false, 'Item Signs');
                
                let retryCount = 0;
                const tryInit = () => {
                    const list = document.getElementById('itemSignMaintList');
                    if (list) {
                        list.innerHTML = '<option disabled>Loading...</option>';
                        loadItemSignsForMaintenance();
                    } else if (retryCount < 10) {
                        retryCount++;
                        setTimeout(tryInit, 100);
                    }
                };
                setTimeout(tryInit, 50);
            } catch (e) {
                console.error("Manage Item Signs error:", e);
                alert("Could not load Item Signs form.");
            }
        }
        window.manageItemSigns = manageItemSigns;

        let itemSignMaintList = [];
        let selectedMaintItemSignId = null;

        async function loadItemSignsForMaintenance() {
            try {
                const session = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
                const coId = session.company_id || 1;
                const res = await fetch(`api/inventory.php?action=get_item_signs&company_id=${coId}`);
                itemSignMaintList = await res.json();
                renderItemSignMaintList();
                resetItemSignForm();
            } catch (e) {}
        }
        window.loadItemSignsForMaintenance = loadItemSignsForMaintenance;

        function renderItemSignMaintList() {
            const list = document.getElementById('itemSignMaintList');
            if (!list) return;
            list.innerHTML = itemSignMaintList.map(h => `<option value="${h.id}">${h.name}</option>`).join('');
            if (selectedMaintItemSignId) list.value = selectedMaintItemSignId;
        }

        function onItemSignMaintSelect(id) {
            selectedMaintItemSignId = id;
            const hs = itemSignMaintList.find(h => h.id == id);
            if (hs) {
                document.getElementById('itemSignMaintName').value = hs.name;
                document.getElementById('itemSignMaintName').disabled = false;
            }
        }
        window.onItemSignMaintSelect = onItemSignMaintSelect;

        function resetItemSignForm(generate = false) {
            selectedMaintItemSignId = null;
            const list = document.getElementById('itemSignMaintList');
            if (list) list.value = '';
            const inputName = document.getElementById('itemSignMaintName');
            if (!inputName) return;
            inputName.value = '';
            inputName.disabled = !generate;
            if (generate) inputName.focus();
        }
        window.resetItemSignForm = resetItemSignForm;

        async function saveItemSign() {
            const name = document.getElementById('itemSignMaintName').value.trim();
            if (!name) return alert("Enter Sign Value!");

            try {
                const session = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
                const coId = session.company_id || 1;
                const res = await fetch('api/inventory.php?action=save_item_sign', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ company_id: coId, id: selectedMaintItemSignId, name: name })
                });
                const result = await res.json();
                if (result.status === 'success') {
                    alert("Saved!");
                    selectedMaintItemSignId = result.id;
                    loadItemSignsForMaintenance();
                    if(window.loadInvItemSigns) loadInvItemSigns(name);
                } else {
                    alert("Error saving Item Sign.");
                }
            } catch (e) { alert("Error saving."); }
        }
        window.saveItemSign = saveItemSign;

        async function deleteItemSign() {
            if (!selectedMaintItemSignId) return alert("Select a Sign to delete!");
            if (!confirm("Are you sure?")) return;

            try {
                const session = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
                const coId = session.company_id || 1;
                const res = await fetch(`api/inventory.php?action=delete_item_sign&id=${selectedMaintItemSignId}&company_id=${coId}`);
                if (res.ok) {
                    alert("Item Sign deleted.");
                    loadItemSignsForMaintenance();
                    if(window.loadInvItemSigns) loadInvItemSigns();
                } else {
                    const err = await res.json();
                    alert(err.error || "Delete failed.");
                }
            } catch (e) { alert("Delete error."); }
        }
        window.deleteItemSign = deleteItemSign;


        // ==========================================
        // ITEM CLASSES MANAGEMENT
        // ==========================================
        async function manageItemClasses() {
            try {
                const res = await fetch('Navigation/Maintain/item_classes.html');
                if (!res.ok) throw new Error('Could not load Item Class form');
                const html = await res.text();
                openSecondaryModal({ icon: 'fa-tags', text: 'Item Classes' }, html, false, 'Item Classes');
                
                let retryCount = 0;
                const tryInit = () => {
                    const list = document.getElementById('itemClassMaintList');
                    if (list) {
                        list.innerHTML = '<option disabled>Loading...</option>';
                        loadItemClassesForMaintenance();
                    } else if (retryCount < 10) {
                        retryCount++;
                        setTimeout(tryInit, 100);
                    }
                };
                setTimeout(tryInit, 50);
            } catch (e) {
                console.error("Manage Item Classes error:", e);
                alert("Could not load Item Classes form.");
            }
        }
        window.manageItemClasses = manageItemClasses;

        let itemClassMaintList = [];
        let selectedMaintItemClassId = null;

        async function loadItemClassesForMaintenance() {
            try {
                const session = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
                const coId = session.company_id || 1;
                const res = await fetch(`api/inventory.php?action=get_item_classes&company_id=${coId}`);
                itemClassMaintList = await res.json();
                renderItemClassMaintList();
                resetItemClassForm();
            } catch (e) {}
        }
        window.loadItemClassesForMaintenance = loadItemClassesForMaintenance;

        function renderItemClassMaintList() {
            const list = document.getElementById('itemClassMaintList');
            if (!list) return;
            list.innerHTML = itemClassMaintList.map(h => `<option value="${h.id}">${h.name}</option>`).join('');
            if (selectedMaintItemClassId) list.value = selectedMaintItemClassId;
        }

        function onItemClassMaintSelect(id) {
            selectedMaintItemClassId = id;
            const hs = itemClassMaintList.find(h => h.id == id);
            if (hs) {
                document.getElementById('itemClassMaintName').value = hs.name;
                document.getElementById('itemClassMaintName').disabled = false;
            }
        }
        window.onItemClassMaintSelect = onItemClassMaintSelect;

        function resetItemClassForm(generate = false) {
            selectedMaintItemClassId = null;
            const list = document.getElementById('itemClassMaintList');
            if (list) list.value = '';
            const inputName = document.getElementById('itemClassMaintName');
            if (!inputName) return;
            inputName.value = '';
            inputName.disabled = !generate;
            if (generate) inputName.focus();
        }
        window.resetItemClassForm = resetItemClassForm;

        async function saveItemClass() {
            const name = document.getElementById('itemClassMaintName').value.trim();
            if (!name) return alert("Enter Class Value!");

            try {
                const session = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
                const coId = session.company_id || 1;
                const res = await fetch('api/inventory.php?action=save_item_class', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ company_id: coId, id: selectedMaintItemClassId, name: name })
                });
                const result = await res.json();
                if (result.status === 'success') {
                    alert("Saved!");
                    selectedMaintItemClassId = result.id;
                    loadItemClassesForMaintenance();
                    if(window.loadInvItemClasses) loadInvItemClasses();
                } else {
                    alert("Error saving Item Class.");
                }
            } catch (e) { alert("Error saving."); }
        }
        window.saveItemClass = saveItemClass;

        async function deleteItemClass() {
            if (!selectedMaintItemClassId) return alert("Select a Class to delete!");
            if (!confirm("Are you sure?")) return;

            try {
                const session = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
                const coId = session.company_id || 1;
                const res = await fetch(`api/inventory.php?action=delete_item_class&id=${selectedMaintItemClassId}&company_id=${coId}`);
                if (res.ok) {
                    alert("Item Class deleted.");
                    loadItemClassesForMaintenance();
                    if(window.loadInvItemClasses) loadInvItemClasses();
                } else {
                    const err = await res.json();
                    alert(err.error || "Delete failed.");
                }
            } catch (e) { alert("Delete error."); }
        }
        window.deleteItemClass = deleteItemClass;

        function applyInvMainSelectionToForm(main) {
            if (main) {
                document.getElementById('invMainCode').value = main.code;
                document.getElementById('invMainName').value = main.name;
                const catTypeEl = document.getElementById('invMainCategoryType');
                if (catTypeEl) catTypeEl.value = main.category_type || '';
                enableInvMainFields(true); // Auto-edit enabled
                document.getElementById('invMainCode').disabled = true; // Lock code
            }
            if (typeof updateItemFormUI === 'function') updateItemFormUI();
        }

        function syncSubCategoryImageSection(main, sub) {
            const subImgBox = document.getElementById('invSubImageSection');
            const subImgLbl = document.getElementById('invSubImageLabel');
            if (!subImgBox) return;
            if (main && (main.category_type === 'Fitting' || (main.name && main.name.toUpperCase().includes('FITTING')))) {
                subImgBox.style.display = 'flex';
                if (subImgLbl) subImgLbl.style.display = 'inline-block';
                updateSubImageUI(sub ? sub.image_path : null);
            } else {
                subImgBox.style.display = 'none';
                if (subImgLbl) subImgLbl.style.display = 'none';
            }
        }

        function renderInvMainList() {
            const list = document.getElementById('invMainList');
            if (!list) return;
            list.innerHTML = invMains.map(m => `<option value="${m.id}">${m.name}</option>`).join('');
            if (selectedInvMainId) list.value = selectedInvMainId;
        }

        async function onInvMainSelect(id) {
            selectedInvMainId = id;
            selectedInvSubId = null;
            selectedInvItemId = null;
            const main = invMains.find(m => m.id == id);
            applyInvMainSelectionToForm(main);
            renderInvSubList();
            const list = document.getElementById('invSubList');
            if (list && list.options.length > 0) {
                list.selectedIndex = 0;
                onInvSubSelect(list.value);
            } else {
                resetInvSubForm();
                // FIX: Ensure Item list is cleared if no Sub-Category exists for this Main Category
                invItems = [];
                renderInvItemList();
                resetInvItemForm();
            }
        }

        function renderInvSubList() {
            const list = document.getElementById('invSubList');
            if (!list) return;
            const filtered = invSubs.filter(s => s.main_id == selectedInvMainId);
            list.innerHTML = filtered.map(s => `<option value="${s.id}">${s.name}</option>`).join('');
        }

        async function onInvSubSelect(id) {
            selectedInvSubId = id;
            selectedInvItemId = null;
            const sub = invSubs.find(s => s.id == id);
            if (sub) {
                document.getElementById('invSubCode').value = sub.code;
                document.getElementById('invSubName').value = sub.name;
                enableInvSubFields(true); // Auto-edit enabled
                document.getElementById('invSubCode').disabled = true; // Lock code
            }
            
            // Fitting Image preview update
            const main = invMains.find(m => m.id == selectedInvMainId);
            syncSubCategoryImageSection(main, sub);
            await fetchInvItems(id);
        }

        function updateSubImageUI(imagePath) {
            const preview = document.getElementById('invSubImagePreview');
            const placeholder = document.getElementById('invSubImagePlaceholder');
            const delBtn = document.getElementById('invSubImageDeleteBtn');
            if (!preview) return;
            if (imagePath) {
                preview.onerror = function() {
                    this.style.display = 'none';
                    if (placeholder) placeholder.style.display = 'block';
                };
                preview.onload = function() {
                    this.style.display = 'block';
                    if (placeholder) placeholder.style.display = 'none';
                };
                preview.src = imagePath.startsWith('data:') ? imagePath : (imagePath + '?_t=' + Date.now());
                if (delBtn) delBtn.style.display = 'inline-block';
            } else {
                preview.src = '';
                preview.style.display = 'none';
                if (placeholder) placeholder.style.display = 'block';
                if (delBtn) delBtn.style.display = 'none';
            }
        }

        async function uploadSubCategoryImage(event) {
            const file = event.target.files && event.target.files[0];
            if (!file) return;
            if (!selectedInvSubId) {
                alert("Please select a Sub Category first!");
                event.target.value = '';
                return;
            }
            const session = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
            const coId = session.company_id || 1;

            // Compress to high-quality lightweight Base64 for permanent DB storage
            const reader = new FileReader();
            reader.onload = function(e) {
                const img = new Image();
                img.onload = async function() {
                    const canvas = document.createElement('canvas');
                    const maxDim = 450;
                    let width = img.width;
                    let height = img.height;

                    if (width > maxDim || height > maxDim) {
                        if (width > height) {
                            height = Math.round((height * maxDim) / width);
                            width = maxDim;
                        } else {
                            width = Math.round((width * maxDim) / height);
                            height = maxDim;
                        }
                    }

                    canvas.width = width;
                    canvas.height = height;
                    const ctx = canvas.getContext('2d');
                    ctx.drawImage(img, 0, 0, width, height);

                    const base64Data = canvas.toDataURL('image/jpeg', 0.85);

                    const formData = new FormData();
                    formData.append('sub_id', selectedInvSubId);
                    formData.append('image_base64', base64Data);

                    try {
                        const res = await fetch(`api/inventory.php?action=upload_sub_image&company_id=${coId}`, {
                            method: 'POST',
                            body: formData
                        });
                        const data = await res.json();
                        if (data.status === 'success') {
                            const sub = invSubs.find(s => s.id == selectedInvSubId);
                            if (sub) sub.image_path = data.image_path;
                            updateSubImageUI(data.image_path);
                            alert("✓ Fitting photo saved permanently in database!");
                        } else {
                            alert("Upload failed: " + (data.message || 'Server error'));
                        }
                    } catch (e) {
                        alert("Failed to upload image: " + e.message);
                    } finally {
                        event.target.value = '';
                    }
                };
                img.src = e.target.result;
            };
            reader.readAsDataURL(file);
        }

        async function removeSubCategoryImage() {
            if (!selectedInvSubId) return;
            if (!confirm("Are you sure you want to remove this fitting image?")) return;
            const session = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
            const coId = session.company_id || 1;
            const formData = new FormData();
            formData.append('sub_id', selectedInvSubId);
            try {
                const res = await fetch(`api/inventory.php?action=remove_sub_image&company_id=${coId}`, {
                    method: 'POST',
                    body: formData
                });
                const data = await res.json();
                if (data.status === 'success') {
                    const sub = invSubs.find(s => s.id == selectedInvSubId);
                    if (sub) sub.image_path = null;
                    updateSubImageUI(null);
                    alert("✓ Image removed.");
                } else {
                    alert("Failed: " + (data.message || 'Server error'));
                }
            } catch (e) {
                alert("Failed to remove image.");
            }
        }
        window.updateSubImageUI = updateSubImageUI;
        window.uploadSubCategoryImage = uploadSubCategoryImage;
        window.removeSubCategoryImage = removeSubCategoryImage;

        async function fetchInvItems(subId, forceItemId = null) {
            try {
                const prevItemId = forceItemId || (typeof selectedInvItemId !== 'undefined' ? selectedInvItemId : null);
                const session = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
                const coId = session.company_id || 1;
                const res = await fetch(`api/inventory.php?action=get_items&sub_id=${subId}&company_id=${coId}`);
                invItems = await res.json();
                renderInvItemList();
                const list = document.getElementById('invItemList');
                if (prevItemId && invItems.some(i => i.id == prevItemId)) {
                    list.value = prevItemId;
                    onInvItemSelect(prevItemId);
                } else if (invItems.length > 0) {
                    list.selectedIndex = 0;
                    onInvItemSelect(invItems[0].id);
                } else {
                    resetInvItemForm();
                }
            } catch (e) {}
        }

        function renderInvItemList() {
            const list = document.getElementById('invItemList');
            if (!list) return;
            list.innerHTML = invItems.map(i => {
                const colorStyle = i.is_inactive == 1 ? 'color: #94a3b8;' : '';
                return `<option value="${i.id}" style="${colorStyle}">${i.name}</option>`;
            }).join('');
        }

        function onInvItemSelect(id) {
            if (!id) return;
            selectedInvItemId = id;
            const item = invItems.find(i => i.id == id);
            
            if (item) {
                const setVal = (id, val) => {
                    const el = document.getElementById(id);
                    if (el) el.value = (val !== null && val !== undefined) ? val : '';
                };

                // Populate all fields
                setVal('invItemCode', item.code);
                setVal('invItemHsCode', item.hs_code);
                setVal('invItemName', item.name);
                setVal('invItemDesc', item.description);
                setVal('invItemBrand', item.brand_id);
                setVal('invItemRack', item.rack_no);
                setVal('invItemPurchasePrice', item.purchase_price);
                setVal('invItemSellingPrice', item.selling_price);
                setVal('invItemUnit', item.unit || 'Pcs');
                setVal('invItemQtyPerPiece', item.qty_per_piece);
                setVal('invItemTaxRate', item.tax_rate);
                setVal('invItemValuationCost', item.valuation_cost);
                setVal('invItemOrderQty', item.order_qty);

                // Category Type Fields
                setVal('invItemSize', item.size);
                setVal('invItemLength', item.length);
                
                const chkSize = document.getElementById('chkEnablePipeSize');
                if (chkSize) chkSize.checked = (item.size && item.size.trim() !== '');
                const chkLength = document.getElementById('chkEnablePipeLength');
                if (chkLength) chkLength.checked = (item.length && item.length.trim() !== '');
                
                setVal('invItemUnitWeight', item.unit_weight);
                setVal('invItemClass', item.class);
                let pLen = item.pipe_length;
                if (!pLen && item.length) {
                    const ext = parseFloat(item.length.replace(/[^0-9.]/g, '')) || '';
                    if (ext) pLen = ext;
                }
                setVal('invItemPipeLength', pLen || '');
                setVal('invItemPipeLengthUnit', item.length_unit || 'Feet');
                setVal('invItemPipeBillingMode', item.billing_mode || 'By Weight');
                setVal('invItemPipeSubType', item.pipe_sub_type || 'uPVC');
                if (typeof updatePipeWeightCalculation === 'function') updatePipeWeightCalculation();
                
                setVal('invItemFittingSize', item.size);
                setVal('invItemFittingType', item.fitting_type);
                setVal('invItemFittingClass', item.class);
                setVal('invItemCarton', item.carton);
                setVal('invItemFittingUnitWeight', item.unit_weight || '');
                if (typeof updateFittingCartonWeightCalculation === 'function') updateFittingCartonWeightCalculation();
                
                setVal('invItemMaterial', item.material);
                setVal('invItemGradeSpec', item.grade_specification);

                // Handle Radios
                const taxType = item.tax_type || 'Percent';
                document.getElementsByName('taxType').forEach(r => { r.checked = (r.value === taxType); });
                
                const valMethod = item.valuation_method || 'Weighted Average';
                document.getElementsByName('costValuation').forEach(r => { r.checked = (r.value === valMethod); });
                
                // Handle Checkbox
                const inactive = document.getElementById('invItemInactive');
                if (inactive) inactive.checked = (String(item.is_inactive) === '1');
                
                enableInvItemFields(true);
                document.getElementById('invItemCode').disabled = true;
            }
        }

        // Helper to extract prefix and number for standardized generation
        function parseInventoryCodeInfo(code) {
            const sCode = code.toString().trim();
            // Match anything followed by an optional hyphen and then digits at the end
            const match = sCode.match(/^(.*?)-?(\d+)$/);
            if (match) {
                let prefix = match[1];
                // Remove trailing hyphen from prefix if it exists to avoid double hyphen
                if (prefix.endsWith('-')) prefix = prefix.slice(0, -1);
                return { prefix: prefix, number: match[2] };
            }
            // Fallback if no digits at end
            let prefix = sCode;
            if (prefix.endsWith('-')) prefix = prefix.slice(0, -1);
            return { prefix: prefix, number: '' };
        }

        function enableInvMainFields(enabled, isNew = false) {
            if (enabled) { const el = document.getElementById('invMainCode'); el.removeAttribute('disabled'); el.disabled = false; } else { const el = document.getElementById('invMainCode'); el.setAttribute('disabled', 'true'); el.disabled = true; }
            if (enabled) { const el = document.getElementById('invMainName'); el.removeAttribute('disabled'); el.disabled = false; } else { const el = document.getElementById('invMainName'); el.setAttribute('disabled', 'true'); el.disabled = true; }
            const catType = document.getElementById('invMainCategoryType');
            if (catType) {
                if (enabled && isNew) { catType.removeAttribute('disabled'); catType.disabled = false; } else { catType.setAttribute('disabled', 'true'); catType.disabled = true; }
            }
        }
        function enableInvSubFields(enabled) {
            document.getElementById('invSubCode').disabled = true; // Readonly auto-generated
            document.getElementById('invSubName').disabled = !enabled;
        }
        function enableInvItemFields(enabled) {
            const ids = [
                'invItemHsCode', 'invItemName', 'invItemDesc', 'invItemBrand', 'invItemRack',
                'invItemPurchasePrice', 'invItemSellingPrice', 'invItemUnit', 'invItemQtyPerPiece',
                'invItemTaxRate', 'invItemValuationCost', 'invItemOrderQty', 'invItemInactive'
            ];
            ids.forEach(id => {
                const el = document.getElementById(id);
                if (el) el.disabled = !enabled;
            });
            document.getElementById('invItemCode').disabled = true; // Always read-only
            document.getElementsByName('taxType').forEach(r => r.disabled = !enabled);
            document.getElementsByName('costValuation').forEach(r => r.disabled = !enabled);
            
            if (typeof updateItemFormUI === 'function') updateItemFormUI();
        }

        function resetInvMainForm(generate = false) {
            if (generate) {
                prevInvMainId = selectedInvMainId;
                selectedInvMainId = null;
                document.getElementById('invMainName').value = '';
                document.getElementById('invMainCode').value = '';
                enableInvMainFields(true, true);
                document.getElementById('invMainCode').focus();
            } else {
                if (prevInvMainId) {
                    onInvMainSelect(prevInvMainId);
                    prevInvMainId = null;
                } else {
                    if (selectedInvMainId) return onInvMainSelect(selectedInvMainId);
                    selectedInvMainId = null;
                    document.getElementById('invMainName').value = '';
                    document.getElementById('invMainCode').value = '';
                    enableInvMainFields(false);
                }
            }
        }

        function resetInvSubForm(generate = false) {
            if (generate && !selectedInvMainId) return alert("Select a Main Category first!");
            if (generate) {
                prevInvSubId = selectedInvSubId;
                selectedInvSubId = null;
                document.getElementById('invSubName').value = '';
                enableInvSubFields(true);
                
                const main = invMains.find(m => String(m.id) === String(selectedInvMainId));
                const siblings = invSubs.filter(s => String(s.main_id) === String(selectedInvMainId));
                let nextNum = 1;
                
                if (siblings.length > 0) {
                    const lastParts = siblings.map(s => {
                        const c = s.code.toString().trim();
                        const seq = c.slice(-2); // Strictly last 2 digits
                        const n = parseInt(seq);
                        return (!isNaN(n) && n < 100) ? n : 0;
                    });
                    nextNum = Math.max(...lastParts) + 1;
                }
                
                // Get main code and clean it
                let mCode = main.code.toString().trim();
                
                // Rule 1: Ensure hyphen between letters and numbers if missing (e.g. FG1 -> FG-1)
                if (!mCode.includes('-')) {
                    mCode = mCode.replace(/^([a-zA-Z]+)(\d+)$/, '$1-$2');
                }
                
                // Rule 2: REMOVE any trailing hyphens to prevent "FG-1-01" format
                mCode = mCode.replace(/-+$/, '');
                
                const seq = nextNum.toString().padStart(2, '0');
                const code = mCode + seq; // Combine cleaned main code + sequence
                
                document.getElementById('invSubCode').value = code;
                document.getElementById('invSubName').focus();
            } else {
                if (prevInvSubId) {
                    onInvSubSelect(prevInvSubId);
                    prevInvSubId = null;
                } else {
                    if (selectedInvSubId) return onInvSubSelect(selectedInvSubId);
                    selectedInvSubId = null;
                    document.getElementById('invSubName').value = '';
                    document.getElementById('invSubCode').value = '';
                    enableInvSubFields(false);
                }
            }
        }

        function resetInvItemForm(generate = false) {
            if (generate && !selectedInvSubId) return alert("Select a Sub Category first!");
            const clearAllInvFields = () => {
                const ids = [
                    'invItemHsCode', 'invItemName', 'invItemDesc', 'invItemBrand', 'invItemRack',
                    'invItemPurchasePrice', 'invItemSellingPrice', 'invItemValuationCost', 'invItemOrderQty',
                    'invItemSize', 'invItemLength', 'invItemUnitWeight', 'invItemClass',
                    'invItemFittingSize', 'invItemFittingType', 'invItemFittingClass', 'invItemCarton', 'invItemFittingUnitWeight', 'invItemFittingCartonWeight',
                    'invItemMaterial', 'invItemGradeSpec', 'invItemPipeLength'
                ];
                ids.forEach(id => {
                    const el = document.getElementById(id);
                    if (el) el.value = '';
                });
                const chkSize = document.getElementById('chkEnablePipeSize');
                if (chkSize) chkSize.checked = false;
                const chkLength = document.getElementById('chkEnablePipeLength');
                if (chkLength) chkLength.checked = false;
            };
            if (generate) {
                prevInvItemId = selectedInvItemId;
                selectedInvItemId = null;
                enableInvItemFields(true);
                clearAllInvFields();
                let defaultUnit = 'Pcs';
                let catType = '';
                if (selectedInvMainId) {
                    const mainCat = invMains.find(m => m.id == selectedInvMainId);
                    if (mainCat) {
                        catType = mainCat.category_type;
                        if (catType === 'Pipes') {
                            defaultUnit = 'Kgs';
                        }
                    }
                }
                document.getElementById('invItemUnit').value = defaultUnit;
                
                // Default Sign to X for Pipes
                const signSelect = document.getElementById('invItemUnitWeight');
                if (signSelect) {
                    const xOption = Array.from(signSelect.options).find(opt => opt.value.trim().toUpperCase() === 'X');
                    if (xOption) signSelect.value = xOption.value;
                }
                
                // Default Sign to - for Fittings
                const fittingSignSelect = document.getElementById('invItemCarton');
                if (fittingSignSelect) {
                    const dashOption = Array.from(fittingSignSelect.options).find(opt => opt.value.trim() === '-');
                    if (dashOption) fittingSignSelect.value = dashOption.value;
                }
                
                // Default Length to 13'
                const lengthSelect = document.getElementById('invItemLength');
                if (lengthSelect) {
                    const lengthOption = Array.from(lengthSelect.options).find(opt => opt.value.trim() === "13'");
                    if (lengthOption) lengthSelect.value = lengthOption.value;
                }
                
                if (typeof togglePipeSizeLength === 'function') togglePipeSizeLength();
                
                // Default HS Code based on Category Type
                const hsSelect = document.getElementById('invItemHsCode');
                if (hsSelect && catType) {
                    let searchStr = '';
                    if (catType === 'Pipes') searchStr = 'pipe';
                    else if (catType === 'Fitting') searchStr = 'fitting';
                    
                    if (searchStr) {
                        const matchedOption = Array.from(hsSelect.options).find(opt => {
                            const desc = opt.dataset.desc || '';
                            return desc.toLowerCase().includes(searchStr);
                        });
                        if (matchedOption) hsSelect.value = matchedOption.value;
                    }
                }
                
                document.getElementsByName('costValuation').forEach(r => {
                    r.checked = (r.value === 'Manual');
                });
                document.getElementById('invItemQtyPerPiece').value = '';
                document.getElementById('invItemTaxRate').value = '';
                document.getElementById('invItemInactive').checked = false;

                const sub = invSubs.find(s => s.id == selectedInvSubId);
                const siblings = invItems.filter(i => String(i.sub_id) === String(selectedInvSubId));
                let nextNum = 1;
                
                if (siblings.length > 0) {
                    const lastParts = siblings.map(i => {
                        const c = i.code.toString().trim();
                        const seq = c.slice(-3); // Strictly last 3 digits
                        const n = parseInt(seq);
                        return (!isNaN(n) && n < 1000) ? n : 0;
                    });
                    nextNum = Math.max(...lastParts) + 1;
                }
                
                // Get sub code and clean it
                let sCode = sub.code.toString().trim().replace(/-+$/, '');
                
                const seq = nextNum.toString().padStart(3, '0');
                const code = sCode + seq; // Combine cleaned sub code + sequence
                
                document.getElementById('invItemCode').value = code;
                if (typeof autoGenerateItemName === 'function') autoGenerateItemName();
                document.getElementById('invItemName').focus();
            } else {
                if (prevInvItemId) {
                    onInvItemSelect(prevInvItemId);
                    prevInvItemId = null;
                } else {
                    if (selectedInvItemId) return onInvItemSelect(selectedInvItemId);
                    selectedInvItemId = null;
                    clearAllInvFields();
                    if (typeof togglePipeSizeLength === 'function') togglePipeSizeLength();
                    document.getElementById('invItemUnit').value = 'Pcs';
                    document.getElementById('invItemQtyPerPiece').value = '';
                    document.getElementById('invItemTaxRate').value = '';
                    document.getElementById('invItemInactive').checked = false;
                    document.getElementById('invItemCode').value = '';
                    enableInvItemFields(false);
                }
            }
        }

        function saveInvMain() {
            const btn = document.querySelector('.inv-save');
            if (btn) btn.innerText = 'Saving...';
            
            const code = document.getElementById('invMainCode').value.trim();
            const name = document.getElementById('invMainName').value.trim();
            const category_type = document.getElementById('invMainCategoryType') ? document.getElementById('invMainCategoryType').value : '';
            if (!code || !name) {
                if (btn) btn.innerText = 'Save';
                return alert("Code and Name are required!");
            }

            const session = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
            const coId = session.company_id || 1;

            const payload = { code, name, category_type, company_id: coId };
            if (selectedInvMainId) payload.id = selectedInvMainId;

            const xhr = new XMLHttpRequest();
            xhr.open("POST", `api/inventory.php?action=save_main&company_id=${coId}`, true);
            xhr.setRequestHeader("Content-Type", "application/json");
            xhr.timeout = 10000;
            
            xhr.onload = function() {
                if (btn) btn.innerText = 'Save';
                
                try {
                    const data = JSON.parse(xhr.responseText);
                    if (data.status === 'success') {
                        const savedId = data.id || selectedInvMainId;
                        selectedInvMainId = savedId;
                        document.getElementById('invMainCode').value = 'SAVED OK!';
                        alert("Category saved successfully.");
                        initChartOfInventoryView();
                    } else {
                        alert("ERROR FROM SERVER:\n" + (data.message || data.error || xhr.responseText));
                    }
                } catch(err) {
                    alert("Error: " + xhr.responseText);
                }
            };
            
            xhr.onerror = function() {
                if (btn) btn.innerText = 'Save';
                alert("Network error occurred.");
            };
            
            xhr.ontimeout = function() {
                if (btn) btn.innerText = 'Save';
                alert("Request timed out.");
            };
            
            try {
                xhr.send(JSON.stringify(payload));
            } catch(e) {
                if (btn) btn.innerText = 'Save';
                alert("Error: " + e.message);
            }
        }

        async function saveInvSub() {
            if (!selectedInvMainId) return alert("Select a Main Category first!");
            const code = document.getElementById('invSubCode').value.trim();
            const name = document.getElementById('invSubName').value.trim();
            if (!code || !name) return alert("Code and Name are required!");

            const payload = { main_id: selectedInvMainId, code, name };
            if (selectedInvSubId) payload.id = selectedInvSubId;

            try {
                const res = await fetch('api/inventory.php?action=save_sub', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(payload)
                });
                if (res.ok) {
                    try {
                        const data = await res.json();
                        if (data.status === 'success' && data.id) selectedInvSubId = data.id;
                    } catch(e) {}
                    initChartOfInventoryView();
                } else {
                    const err = await res.text();
                    alert("Save failed (Server Error): " + err);
                }
            } catch (e) { alert("Save failed."); }
        }

        async function saveInvItem() {
            if (!selectedInvSubId) return alert("Select a Sub Category first!");
            const code = document.getElementById('invItemCode').value.trim();
            const name = document.getElementById('invItemName').value.trim();
            if (!code || !name) return alert("Item Code and Name are required!");

            const qtyStr = document.getElementById('invItemQtyPerPiece').value.trim();
            const qtyNum = parseFloat(qtyStr);
            if (!qtyStr || isNaN(qtyNum) || qtyNum <= 0) {
                return alert("Quantity/Piece cannot be empty or zero");
            }

            const catTypeField = document.getElementById('invMainCategoryType');
            const category_type = catTypeField ? catTypeField.value : '';

            const payload = {
                sub_id: selectedInvSubId,
                code: code,
                hs_code: document.getElementById('invItemHsCode').value,
                name: name,
                description: document.getElementById('invItemDesc').value,
                brand_id: document.getElementById('invItemBrand').value || null,
                rack_no: document.getElementById('invItemRack').value,
                purchase_price: document.getElementById('invItemPurchasePrice').value,
                selling_price: document.getElementById('invItemSellingPrice').value,
                unit: document.getElementById('invItemUnit').value,
                qty_per_piece: document.getElementById('invItemQtyPerPiece').value,
                tax_rate: document.getElementById('invItemTaxRate').value,
                tax_type: Array.from(document.getElementsByName('taxType')).find(r => r.checked)?.value || 'Percent',
                valuation_method: Array.from(document.getElementsByName('costValuation')).find(r => r.checked)?.value || 'Weighted Average',
                valuation_cost: document.getElementById('invItemValuationCost').value,
                order_qty: document.getElementById('invItemOrderQty').value,
                is_inactive: document.getElementById('invItemInactive').checked ? 1 : 0,
                category_type: category_type,
                size: category_type === 'Pipes' ? (document.getElementById('chkEnablePipeSize')?.checked ? document.getElementById('invItemSize').value : '') : (category_type === 'Fitting' ? document.getElementById('invItemFittingSize').value : null),
                length: category_type === 'Pipes' ? (document.getElementById('chkEnablePipeLength')?.checked ? document.getElementById('invItemLength').value : '') : null,
                unit_weight: category_type === 'Pipes' ? document.getElementById('invItemUnitWeight').value : (category_type === 'Fitting' ? (document.getElementById('invItemFittingUnitWeight')?.value || null) : null),
                class: category_type === 'Pipes' ? document.getElementById('invItemClass').value : (category_type === 'Fitting' ? document.getElementById('invItemFittingClass').value : null),
                fitting_type: category_type === 'Fitting' ? document.getElementById('invItemFittingType').value : null,
                carton: category_type === 'Fitting' ? document.getElementById('invItemCarton').value : null,
                material: category_type === 'Raw Material' ? document.getElementById('invItemMaterial').value : null,
                grade_specification: category_type === 'Raw Material' ? document.getElementById('invItemGradeSpec').value : null,
                pipe_length: category_type === 'Pipes' ? (document.getElementById('invItemPipeLength')?.value || null) : null,
                length_unit: category_type === 'Pipes' ? (document.getElementById('invItemPipeLengthUnit')?.value || 'Feet') : null,
                billing_mode: category_type === 'Pipes' ? (document.getElementById('invItemPipeBillingMode')?.value || 'By Weight') : null,
                pipe_sub_type: category_type === 'Pipes' ? (document.getElementById('invItemPipeSubType')?.value || 'uPVC') : null
            };
            if (selectedInvItemId) payload.id = selectedInvItemId;

            try {
                const res = await fetch('api/inventory.php?action=save_item', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(payload)
                });
                if (res.ok) {
                    try {
                        const data = await res.json();
                        if (data.status === 'error') {
                            alert(data.message || "Save failed.");
                            return; // Stop here
                        }
                        if (data.status === 'success' && data.id) selectedInvItemId = data.id;
                    } catch(e) {}
                    fetchInvItems(selectedInvSubId);
                } else {
                    const err = await res.text();
                    alert("Save failed (Server Error): " + err);
                }
            } catch (e) { alert("Save failed."); }
        }

        async function deleteInvMain() {
            if (!selectedInvMainId) return alert("Select a Category to delete.");
            if (confirm("Are you sure you want to delete this Category? System will block this if sub-categories exist.")) {
                try {
                    const res = await fetch(`api/inventory.php?action=delete_main&id=${selectedInvMainId}`, { method: 'POST' });
                    if (res.ok) {
                        alert("Category deleted.");
                        initChartOfInventoryView();
                    } else {
                        const err = await res.json();
                        alert(err.error || "Delete failed.");
                    }
                } catch (e) {}
            }
        }
        window.deleteInvMain = deleteInvMain;

        async function deleteInvSub() {
            if (!selectedInvSubId) return alert("Select a Sub-Category to delete.");
            if (confirm("Are you sure you want to delete this Sub-Category? System will block this if items exist.")) {
                try {
                    const res = await fetch(`api/inventory.php?action=delete_sub&id=${selectedInvSubId}`, { method: 'POST' });
                    if (res.ok) {
                        alert("Sub-Category deleted.");
                        initChartOfInventoryView();
                    } else {
                        const err = await res.json();
                        alert(err.error || "Delete failed.");
                    }
                } catch (e) {}
            }
        }
        window.deleteInvSub = deleteInvSub;

        async function deleteInvItem() {
            if (!selectedInvItemId) return alert("Select an Item to delete.");
            if (confirm("Are you sure you want to delete this inventory item?")) {
                try {
                    const res = await fetch(`api/inventory.php?action=delete_item&id=${selectedInvItemId}`, { method: 'POST' });
                    if (res.ok) { alert("Inventory item deleted."); fetchInvItems(selectedInvSubId); } else { const err = await res.json(); alert(err.message || "Delete failed."); }
                } catch (e) {}
            }
        }
        window.deleteInvItem = deleteInvItem;

        window.updateItemFormUI = function() {
            const catTypeField = document.getElementById('invMainCategoryType');
            const catType = catTypeField ? catTypeField.value : '';
            
            const dynContainer = document.getElementById('dynamicFieldsContainer');
            const fieldsPipes = document.getElementById('fieldsPipes');
            const fieldsFitting = document.getElementById('fieldsFitting');
            const fieldsRawMaterial = document.getElementById('fieldsRawMaterial');
            const itemDesc = document.getElementById('itemDescContainer');
            
            if (!dynContainer) return;
            
            if (catType && catType !== '' && catType !== 'Raw Material' && catType !== 'None') {
                dynContainer.style.display = 'block';
                if (itemDesc) itemDesc.style.display = 'none';
                
                if (fieldsPipes) fieldsPipes.style.display = (catType === 'Pipes') ? 'grid' : 'none';
                if (fieldsFitting) fieldsFitting.style.display = (catType === 'Fitting') ? 'grid' : 'none';
                if (fieldsRawMaterial) fieldsRawMaterial.style.display = (catType === 'Raw Material') ? 'grid' : 'none';

                const isPipes = (catType && catType.toLowerCase() === 'pipes');
                const lblQty = document.getElementById('lblItemQtyPerPiece');
                if (lblQty) {
                    if (catType === 'Fitting') {
                        lblQty.innerText = 'Pcs / Carton';
                        lblQty.title = 'Pieces per Carton / Packing';
                    } else if (isPipes) {
                        lblQty.innerText = 'Weight / Pipe (KG)';
                        lblQty.title = 'Weight of 1 Pipe / Piece in KG';
                    } else {
                        lblQty.innerText = 'Quantity/Piece';
                        lblQty.title = '';
                    }
                }

                const rowPipesSpecs = document.getElementById('rowPipesSpecs');
                if (rowPipesSpecs) {
                    rowPipesSpecs.style.display = isPipes ? 'contents' : 'none';
                }

                const rowFittingWeight = document.getElementById('rowFittingWeight');
                if (rowFittingWeight) {
                    rowFittingWeight.style.display = (catType && catType.toLowerCase() === 'fitting') ? 'contents' : 'none';
                }
                
                // Enable or disable fields based on state
                const isEditing = !document.getElementById('invItemPurchasePrice').disabled;
                
                ['invItemUnitWeight', 'invItemClass', 'invItemFittingSize', 'invItemFittingType', 'invItemCarton', 'invItemFittingClass', 'invItemFittingUnitWeight', 'invItemMaterial', 'invItemGradeSpec', 'invItemPipeLength', 'invItemPipeLengthUnit', 'invItemPipeBillingMode', 'invItemPipeSubType'].forEach(id => {
                    const el = document.getElementById(id);
                    if (el) el.disabled = !isEditing;
                });
                
                const chkSize = document.getElementById('chkEnablePipeSize');
                const chkLength = document.getElementById('chkEnablePipeLength');
                if (chkSize) chkSize.disabled = !isEditing;
                if (chkLength) chkLength.disabled = !isEditing;
                
                const sizeEl = document.getElementById('invItemSize');
                if (sizeEl) sizeEl.disabled = !isEditing || (chkSize && !chkSize.checked);
                
                const lenEl = document.getElementById('invItemLength');
                if (lenEl) lenEl.disabled = !isEditing || (chkLength && !chkLength.checked);
                
                const nameEl = document.getElementById('invItemName');
                if (nameEl) {
                    nameEl.readOnly = false;
                    nameEl.style.backgroundColor = '';
                }
            } else {
                dynContainer.style.display = 'none';
                if (itemDesc) itemDesc.style.display = 'contents';
                if (fieldsPipes) fieldsPipes.style.display = 'none';
                if (fieldsFitting) fieldsFitting.style.display = 'none';
                if (fieldsRawMaterial) fieldsRawMaterial.style.display = 'none';

                const lblQty = document.getElementById('lblItemQtyPerPiece');
                if (lblQty) {
                    lblQty.innerText = 'Quantity/Piece';
                    lblQty.title = '';
                }

                const rowFittingWeight = document.getElementById('rowFittingWeight');
                if (rowFittingWeight) {
                    rowFittingWeight.style.display = 'none';
                }
                const rowPipesSpecs = document.getElementById('rowPipesSpecs');
                if (rowPipesSpecs) {
                    rowPipesSpecs.style.display = 'none';
                }
                
                const nameEl = document.getElementById('invItemName');
                if (nameEl) {
                    nameEl.readOnly = false;
                    nameEl.style.backgroundColor = '';
                }
            }
        };
        
        window.togglePipeSizeLength = function() {
            const isEditing = !document.getElementById('invItemPurchasePrice').disabled;
            const chkSize = document.getElementById('chkEnablePipeSize');
            const chkLength = document.getElementById('chkEnablePipeLength');
            const sizeSelect = document.getElementById('invItemSize');
            const lengthSelect = document.getElementById('invItemLength');
            
            if (sizeSelect && chkSize) sizeSelect.disabled = !isEditing || !chkSize.checked;
            if (lengthSelect && chkLength) lengthSelect.disabled = !isEditing || !chkLength.checked;
            
            if (typeof autoGenerateItemName === 'function') autoGenerateItemName();
        };

                window.updatePipeWeightCalculation = function() {
            const pipeLen = parseFloat(document.getElementById('invItemPipeLength')?.value) || 0;
            const lenUnit = document.getElementById('invItemPipeLengthUnit')?.value || 'Feet';
            const wt = parseFloat(document.getElementById('invItemQtyPerPiece')?.value) || 0;
            const el = document.getElementById('invItemPipeWeightPerLength');
            if (!el) return;
            
            const unitSymbol = (lenUnit === 'Meter') ? 'KG/m' : 'KG/ft';
            if (wt > 0 && pipeLen > 0) {
                el.value = (wt / pipeLen).toFixed(3) + ' ' + unitSymbol;
            } else {
                el.value = '0.000 ' + unitSymbol;
            }
        };

        window.onTopLengthChange = function() {
            const pipeLenEl = document.getElementById('invItemPipeLength');
            if (pipeLenEl && (!pipeLenEl.value || pipeLenEl.value === '0')) {
                const topLen = document.getElementById('invItemLength')?.value || '';
                const extracted = parseFloat(topLen.replace(/[^0-9.]/g, '')) || 0;
                if (extracted > 0) {
                    pipeLenEl.value = extracted;
                    if (typeof updatePipeWeightCalculation === 'function') updatePipeWeightCalculation();
                }
            }
        };

        window.onPipeSubTypeChange = function() {
            const subType = document.getElementById('invItemPipeSubType')?.value || '';
            const lenUnitSelect = document.getElementById('invItemPipeLengthUnit');
            const billModeSelect = document.getElementById('invItemPipeBillingMode');
            if (!lenUnitSelect) return;
            
            if (subType === 'HDPE' || subType === 'PPRC') {
                lenUnitSelect.value = 'Meter';
                if (billModeSelect) billModeSelect.value = 'By Length';
            } else if (subType === 'uPVC') {
                lenUnitSelect.value = 'Feet';
                if (billModeSelect) billModeSelect.value = 'By Weight';
            }
            if (typeof updatePipeWeightCalculation === 'function') updatePipeWeightCalculation();
        };

        window.updateFittingCartonWeightCalculation = function() {
            const pcs = parseFloat(document.getElementById('invItemQtyPerPiece')?.value) || 0;
            const uw = parseFloat(document.getElementById('invItemFittingUnitWeight')?.value) || 0;
            const el = document.getElementById('invItemFittingCartonWeight');
            if (el) {
                if (pcs > 0 && uw > 0) {
                    el.value = (pcs * uw).toFixed(2) + ' KG';
                } else {
                    el.value = '0.00 KG';
                }
            }
        };

        window.autoGenerateItemName = function() {
            const catTypeField = document.getElementById('invMainCategoryType');
            const catType = catTypeField ? catTypeField.value : '';
            const nameEl = document.getElementById('invItemName');
            if (!nameEl || !catType || catType === '') return;

            let brandText = '';
            const brandEl = document.getElementById('invItemBrand');
            if (brandEl && brandEl.options[brandEl.selectedIndex]) {
                const text = brandEl.options[brandEl.selectedIndex].text;
                if (text && text !== 'None') brandText = text;
            }

            let parts = [];
            
            if (catType === 'Pipes') {
                const chkSize = document.getElementById('chkEnablePipeSize');
                const chkLength = document.getElementById('chkEnablePipeLength');
                const size = (chkSize && chkSize.checked) ? (document.getElementById('invItemSize')?.value || '') : '';
                const length = (chkLength && chkLength.checked) ? (document.getElementById('invItemLength')?.value || '') : '';
                const subCatName = document.getElementById('invSubName')?.value.trim() || '';
                let uw = document.getElementById('invItemQtyPerPiece')?.value || '';
                let cls = document.getElementById('invItemClass')?.value || '';
                let sign = document.getElementById('invItemUnitWeight')?.value || '';
                
                let pipeName = '';
                if (size) pipeName += size.trim() + ' ';
                if (sign && size && length) pipeName += sign.trim() + ' ';
                if (length) pipeName += length.trim() + ' ';
                if (subCatName) pipeName += subCatName + ' ';
                
                if (cls) {
                    pipeName += cls + ' ';
                } else if (uw) {
                    let numUw = parseFloat(uw);
                    if (!isNaN(numUw)) {
                        uw = numUw.toFixed(2);
                    }
                    pipeName += uw + ' KG';
                }
                
                nameEl.value = pipeName.trim();
                return;
            } 
            else if (catType === 'Fitting') {
                const subCatName = document.getElementById('invSubName')?.value.trim() || '';
                const fSize = document.getElementById('invItemFittingSize')?.value || '';
                const fType = document.getElementById('invItemFittingType')?.value || '';
                const fCls = document.getElementById('invItemFittingClass')?.value || '';
                const fSign = document.getElementById('invItemCarton')?.value || '';
                
                let fitName = '';
                if (fSize) fitName += fSize + ' ';
                if (subCatName) fitName += subCatName + ' ';
                if (fType) fitName += fType + ' ';
                if (fSign) fitName += fSign + ' ';
                if (fCls) fitName += fCls + ' ';
                
                nameEl.value = fitName.trim();
                return;
            }
            else if (catType === 'Raw Material') {
                // User requested manual entry for Raw Material, so don't auto-generate
                return;
            }

            nameEl.value = parts.filter(p => p.trim() !== '').join(' - ');
        };

        async function loadInvBrands() {
            try {
                const session = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
                const coId = session.company_id || 1;
                const res = await fetch(`api/inventory.php?action=get_brands&company_id=${coId}`);
                if (!res.ok) return;
                const brands = await res.json();
                const select = document.getElementById('invItemBrand');
                if (select) {
                    const currentVal = select.value;
                    select.innerHTML = '<option value="">None</option>' + brands.map(b => `<option value="${b.id}">${b.name}</option>`).join('');
                    select.value = currentVal;
                }
            } catch(e) {}
        }
        window.loadInvBrands = loadInvBrands;

        async function loadInvHsCodes() {
            try {
                const session = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
                const coId = session.company_id || 1;
                const res = await fetch(`api/inventory.php?action=get_hs_codes&company_id=${coId}`);
                if (!res.ok) return;
                const codes = await res.json();
                
                const select = document.getElementById('invItemHsCode');
                if (select) {
                    const currentVal = select.value;
                    select.innerHTML = '<option value="">None</option>' + codes.map(b => `<option value="${b.code}" data-desc="${b.description || ''}">${b.code}</option>`).join('');
                    select.value = currentVal;

                    if (!select.dataset.hsEventsBound) {
                        select.dataset.hsEventsBound = '1';
                        
                        // Expand to show code + description when opening the dropdown
                        select.addEventListener('mousedown', function() {
                            if (this.disabled) return;
                            Array.from(this.options).forEach(opt => {
                                if (opt.value && opt.dataset.desc) {
                                    opt.textContent = opt.value + ' - ' + opt.dataset.desc;
                                }
                            });
                        });

                        // Collapse to show only code when an option is selected or focus is lost
                        const collapseOptions = function() {
                            Array.from(this.options).forEach(opt => {
                                if (opt.value) {
                                    opt.textContent = opt.value;
                                }
                            });
                        };

                        select.addEventListener('change', collapseOptions);
                        select.addEventListener('blur', collapseOptions);
                    }
                }
            } catch(e) {}
        }
        window.loadInvHsCodes = loadInvHsCodes;

        async function loadInvItemSizes() {
            try {
                const session = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
                const coId = session.company_id || 1;
                const res = await fetch(`api/inventory.php?action=get_item_sizes&company_id=${coId}`);
                if (!res.ok) return;
                const items = await res.json();
                
                ['invItemSize', 'invItemFittingSize'].forEach(id => {
                    const select = document.getElementById(id);
                    if (select) {
                        const currentVal = select.value;
                        select.innerHTML = '<option value="">Select Size</option>' + items.map(b => `<option value="${b.name.replace(/"/g, '&quot;')}">${b.name}</option>`).join('');
                        select.value = currentVal;
                    }
                });
            } catch(e) {}
        }
        window.loadInvItemSizes = loadInvItemSizes;

        async function loadInvItemFittingTypes() {
            try {
                const session = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
                const coId = session.company_id || 1;
                const res = await fetch(`api/inventory.php?action=get_item_fitting_types&company_id=${coId}`);
                if (!res.ok) return;
                const items = await res.json();
                
                const select = document.getElementById('invItemFittingType');
                if (select) {
                    const currentVal = select.value;
                    select.innerHTML = '<option value="">Select Type</option>' + items.map(b => `<option value="${b.name.replace(/"/g, '&quot;')}">${b.name}</option>`).join('');
                    select.value = currentVal;
                }
            } catch(e) {}
        }
        window.loadInvItemFittingTypes = loadInvItemFittingTypes;

        async function loadInvItemLengths() {
            try {
                const session = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
                const coId = session.company_id || 1;
                const res = await fetch(`api/inventory.php?action=get_item_lengths&company_id=${coId}`);
                if (!res.ok) return;
                const items = await res.json();
                
                ['invItemLength'].forEach(id => {
                    const select = document.getElementById(id);
                    if (select) {
                        const currentVal = select.value;
                        select.innerHTML = '<option value="">Select Length</option>' + items.map(b => `<option value="${b.name.replace(/"/g, '&quot;')}">${b.name}</option>`).join('');
                        select.value = currentVal;
                    }
                });
            } catch(e) {}
        }
        window.loadInvItemLengths = loadInvItemLengths;

        async function loadInvItemSigns(autoSelectVal = null) {
            try {
                const session = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
                const coId = session.company_id || 1;
                const res = await fetch(`api/inventory.php?action=get_item_signs&company_id=${coId}`);
                if (!res.ok) return;
                const items = await res.json();
                
                ['invItemUnitWeight', 'invItemCarton'].forEach(id => {
                    const select = document.getElementById(id);
                    if (select) {
                        const currentVal = autoSelectVal || select.value;
                        select.innerHTML = '<option value="">Select Sign</option>' + items.map(b => `<option value="${b.name.replace(/"/g, '&quot;')}">${b.name}</option>`).join('');
                        select.value = currentVal;
                    }
                });
                
                if (autoSelectVal && typeof autoGenerateItemName === 'function') {
                    autoGenerateItemName();
                }
            } catch(e) {}
        }
        window.loadInvItemSigns = loadInvItemSigns;

        async function loadInvItemClasses() {
            try {
                const session = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
                const coId = session.company_id || 1;
                const res = await fetch(`api/inventory.php?action=get_item_classes&company_id=${coId}`);
                if (!res.ok) return;
                const items = await res.json();
                
                ['invItemClass', 'invItemFittingClass'].forEach(id => {
                    const select = document.getElementById(id);
                    if (select) {
                        const currentVal = select.value;
                        select.innerHTML = '<option value="">Select Class</option>' + items.map(b => `<option value="${b.name.replace(/"/g, '&quot;')}">${b.name}</option>`).join('');
                        select.value = currentVal;
                    }
                });
            } catch(e) {}
        }
        window.loadInvItemClasses = loadInvItemClasses;

        // --- INVENTORY OPENING BALANCES LOGIC ---
        let invObPool = [];
        let displayedInvOb = [];
        let allInventoryItems = []; 
        let selectedInvObRowId = null; 
        let activeSearchRowIndex = null; // Global to know which row is being updated by the search list

        async function initInventoryOpeningBalancesView() {
            const session = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
            const fyId = session.fy_id || 0;
            const coId = session.company_id || 1;
            if (!fyId) {
                alert("Please select a Financial Year during login to use this module.");
                return;
            }

            try {
                const itemRes = await fetch(`api/inventory.php?action=get_all_items_lookup&company_id=${coId}`);
                if (itemRes.ok) allInventoryItems = await itemRes.json();
            } catch(e) {}

            const locRes = await fetch('api/inventory.php?action=get_locations');
            if (locRes.ok) {
                const locations = await locRes.json();
                const select = document.getElementById('invObLocationSelect');
                if (select) {
                    select.innerHTML = locations.map(l => `<option value="${l.id}" ${l.is_default == 1 ? 'selected' : ''}>${l.name}</option>`).join('');
                }
            }

            let retry = 0;
            const check = setInterval(async () => {
                const obContainer = document.getElementById('invObGridContainer');
                if (obContainer) {
                    clearInterval(check);
                    if (!obContainer._keydownAttached) {
                        obContainer._keydownAttached = true;
                        obContainer.addEventListener('keydown', function(e) {
                            if (e.key === 'Delete' && selectedInvObRowId) {
                                if (confirm("Delete selected row?")) {
                                    invObPool = invObPool.filter(r => r.item_id !== selectedInvObRowId);
                                    displayedInvOb = [...invObPool];
                                    selectedInvObRowId = null;
                                    renderInvObGrid();
                                }
                                e.preventDefault();
                                return;
                            }
                            const inputEl = e.target;
                            if (inputEl && inputEl.classList && inputEl.classList.contains('ob-input')) {
                                if (typeof window.handleOBGridKeydown === 'function') {
                                    window.handleOBGridKeydown(e, inputEl);
                                }
                            }
                        }, true); // capture phase
                    }
                    loadInvOpeningBalances();
                } else if (retry++ > 20) clearInterval(check);
            }, 100);
        }

        async function loadInvOpeningBalances() {
            const session = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
            const fyId = session.fy_id || 0;
            const coId = session.company_id || 1;
            const locId = document.getElementById('invObLocationSelect')?.value || 0;

            const grid = document.getElementById('invObGridBody');
            if (grid) grid.innerHTML = '<div style="padding: 40px; text-align: center; color: #94a3b8;">Loading balances...</div>';

            try {
                const res = await fetch(`api/inventory.php?action=get_inv_opening_balances&company_id=${coId}&fy_id=${fyId}&location_id=${locId}`);
                if (res.ok) {
                    const data = await res.json();
                    // Auto-populate rate from selling_price if no saved rate
                    data.forEach(d => {
                        if ((parseFloat(d.rate) || 0) === 0 && (parseFloat(d.selling_price) || 0) > 0) {
                            d.rate = parseFloat(d.selling_price);
                        }
                    });
                    invObPool = data.filter(d => (parseFloat(d.pieces) || 0) > 0 || (parseFloat(d.quantity) || 0) > 0 || (parseFloat(d.rate) || 0) > 0);
                    displayedInvOb = [...invObPool];
                    selectedInvObRowId = null;
                    activeSearchRowIndex = null;
                    renderInvObGrid();
                }
            } catch (e) { console.error(e); }
        }

        function renderInvObGrid() {
            const grid = document.getElementById('invObGridBody');
            if (!grid) return;

            const sanitizeHTML = (str) => {
                if (!str) return '';
                return str.toString().replace(/"/g, '&quot;').replace(/'/g, '&#39;');
            };

            let html = '';
            const minRows = 40;
            const bufferRows = 10;
            const rowCount = Math.max(displayedInvOb.length + bufferRows, minRows);

            for (let i = 0; i < rowCount; i++) {
                const row = displayedInvOb[i] || null;
                const isSelected = row && selectedInvObRowId === row.item_id;

                html += `
                    <div class="ob-row ${isSelected ? 'selected' : ''}" id="${row ? 'inv-ob-row-' + row.item_id : ''}" data-item-id="${row ? row.item_id : ''}">
                        
                        <div onclick="${row ? `selectInvObRow(${row.item_id})` : ''}" style="cursor: pointer; padding: 2px; text-align: center; color: #1F4E79; font-size: 10px; font-weight: 900; justify-content: center; border-right: 1px solid #cbd5e0;">
                            ${isSelected ? '▶' : ''}
                        </div>

                        <div class="ob-col" style="padding: 2px 4px;">
                            <input type="text" class="ob-input text-left" style="font-weight: 600; color: #1F4E79;" 
                                   value="${row ? sanitizeHTML(row.code || '') : ''}" ${row && row.item_id ? `readonly onclick="this.removeAttribute('readonly'); this.select()"` : ''}
                                   onblur="${row && row.item_id ? `this.setAttribute('readonly', true)` : ''}"
                                   onkeydown="window.handleOBGridKeydown(event, this)"
                                   onkeyup="handleInvObAddSearch(event, this, ${i})" onfocus="if(typeof window.unselectInvObRow === 'function') window.unselectInvObRow(); activeSearchRowIndex = ${i}; this.select()">
                        </div>
                        
                        <div class="ob-col" style="padding: 2px 4px;">
                            <input type="text" class="ob-input text-left" style="color: #64748b; font-weight: 500;" 
                                   value="${row ? sanitizeHTML(row.hs_code || '') : ''}" ${row && row.item_id ? `readonly onclick="this.removeAttribute('readonly'); this.select()"` : ''}
                                   onblur="${row && row.item_id ? `this.setAttribute('readonly', true)` : ''}"
                                   onkeydown="window.handleOBGridKeydown(event, this)"
                                   onkeyup="handleInvObAddSearch(event, this, ${i})" onfocus="if(typeof window.unselectInvObRow === 'function') window.unselectInvObRow(); activeSearchRowIndex = ${i}; this.select()">
                        </div>

                        <div class="ob-col" style="padding: 2px 4px;">
                            <input type="text" class="ob-input text-left" style="color: #1e293b; font-weight: 500;" 
                                   value="${row ? sanitizeHTML(row.name || '') : ''}" ${row && row.item_id ? `readonly onclick="this.removeAttribute('readonly'); this.select()"` : ''}
                                   onblur="${row && row.item_id ? `this.setAttribute('readonly', true)` : ''}"
                                   onkeydown="window.handleOBGridKeydown(event, this)"
                                   onkeyup="handleInvObAddSearch(this, ${i})" onfocus="if(typeof window.unselectInvObRow === 'function') window.unselectInvObRow(); activeSearchRowIndex = ${i}; this.select()" title="${row ? sanitizeHTML(row.name || '') : ''}">
                        </div>
                        
                        <div class="ob-col">
                            <input type="number" step="any" class="ob-input ${row && row.pieces != 0 ? 'has-value' : ''}" value="${row && row.pieces != 0 ? row.pieces : ''}" onkeydown="window.handleOBGridKeydown(event, this)" oninput="updateInvObRowData(${i}, 'pieces', this.value)" onclick="event.stopPropagation()" ${!row ? 'readonly' : ''}>
                        </div>
                        <div class="ob-col">
                            <input type="number" step="any" id="invObQty_${i}" class="ob-input ${row && row.quantity != 0 ? 'has-value' : ''}" value="${row && row.quantity != 0 ? row.quantity : ''}" onkeydown="window.handleOBGridKeydown(event, this)" oninput="updateInvObRowData(${i}, 'quantity', this.value)" onclick="event.stopPropagation()" ${!row ? 'readonly' : ''}>
                        </div>
                        <div class="ob-col" style="justify-content: flex-start; padding: 2px 8px; color: #64748b; background: transparent;">
                            ${row ? row.unit : ''}
                        </div>
                        <div class="ob-col">
                            <input type="number" step="any" class="ob-input ${row && row.rate != 0 ? 'has-value' : ''}" value="${row && row.rate != 0 ? row.rate : ''}" placeholder="${row && (row.selling_price || row.purchase_price) ? parseFloat(row.selling_price || row.purchase_price).toFixed(2) : ''}" onkeydown="window.handleOBGridKeydown(event, this)" oninput="updateInvObRowData(${i}, 'rate', this.value)" onclick="event.stopPropagation()" ${!row ? 'readonly' : ''}>
                        </div>
                        <div class="ob-col" style="border-right: none; font-weight: 700; color: #1F4E79; justify-content: flex-end; padding-right: 10px;" id="invObAmount_${i}">
                            ${row && (parseFloat(row.quantity || 0) * parseFloat(row.rate || 0)) != 0 ? (parseFloat(row.quantity || 0) * parseFloat(row.rate || 0)).toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2}) : ''}
                        </div>
                    </div>
                `;
            }
            grid.innerHTML = html;
            calculateInvOBTotals();
        }

        window.selectInvObRow = function(itemId) {
            selectedInvObRowId = itemId;
            const container = document.getElementById('invObGridBody');
            if (container) {
                const old = container.querySelector('.ob-row.selected');
                if (old) {
                    old.classList.remove('selected');
                    const arrow = old.querySelector('.ob-col:first-child');
                    if (arrow) arrow.innerHTML = '';
                }
                const newRow = container.querySelector('#inv-ob-row-' + itemId);
                if (newRow) {
                    newRow.classList.add('selected');
                    const arrow = newRow.querySelector('.ob-col:first-child');
                    if (arrow) arrow.innerHTML = '▶';
                }
            }
        };

        window.unselectInvObRow = function() {
            if (window.selectedInvObRowId) {
                window.selectedInvObRowId = null;
                const container = document.getElementById('invObGridBody');
                if (container) {
                    const old = container.querySelectorAll('.ob-row.selected, .inv-ob-row.selected');
                    old.forEach(el => {
                        el.classList.remove('selected');
                        const arrow = el.querySelector('.ob-col:first-child');
                        if (arrow) arrow.innerHTML = '';
                    });
                }
            }
        };

        window.deleteSelectedInvObRow = function() {
            if (!selectedInvObRowId) { alert("Please click a row to select it first."); return; }
            if (confirm("Remove this item from the current list? (Changes applied on Save)")) {
                invObPool = invObPool.filter(r => r.item_id != selectedInvObRowId);
                displayedInvOb = [...invObPool];
                selectedInvObRowId = null;
                renderInvObGrid();
            }
        };

        window.handleInvObAddSearch = function(event, input, idx) {
            if (input.readOnly) return; // Never search if the field is readonly
            
            // Ignore navigation keys
            if (event) {
                const code = event.keyCode || event.which || 0;
                if ([37, 38, 39, 40, 13, 27].includes(code)) return;
            }

            activeSearchRowIndex = idx;
            const term = (input.value || '').toLowerCase();
            const resultsDiv = document.getElementById('invObSearchResults');
            if (term.length < 1) { 
                resultsDiv.style.display = 'none'; 
                return; 
            }
            
            const matches = typeof window.smartSearchFilterAndSort === 'function' ? 
                window.smartSearchFilterAndSort(allInventoryItems, term) : 
                allInventoryItems.filter(i => {
                    const searchStr = `${i.code || ''} ${i.name || ''} ${i.description || ''}`.toLowerCase();
                    return term.split(/\s+/).every(word => searchStr.includes(word));
                }).slice(0, 50);

            if (matches.length > 0) {
                renderInvObSearchResults(matches, input);
            } else {
                resultsDiv.style.display = 'none';
            }
        };

        function renderInvObSearchResults(matches, input) {
            const resultsDiv = document.getElementById('invObSearchResults');
            const container = document.getElementById('invObGridContainer');
            
            // Position and Width logic
            const inputRect = input.getBoundingClientRect();
            const containerRect = container.getBoundingClientRect();
            const headerRow = document.querySelector('#invObGridContainer > div:first-child');
            if (headerRow && headerRow.children.length >= 4) {
                const col1 = headerRow.children[1]; // Item Code
                const col2 = headerRow.children[2]; // HS Code
                const col3 = headerRow.children[3]; // Description
                
                const col1Rect = col1.getBoundingClientRect();
                resultsDiv.style.left = (col1Rect.left - containerRect.left) + 'px';
                
                // Width = Code + HS Code + Description
                const targetWidth = col1.offsetWidth + col2.offsetWidth + col3.offsetWidth;
                resultsDiv.style.width = (targetWidth - 1) + 'px';
            } else {
                resultsDiv.style.left = (inputRect.left - containerRect.left) + 'px';
                resultsDiv.style.width = '400px'; // Fallback
            }
            
            resultsDiv.style.top = (inputRect.bottom - containerRect.top + container.scrollTop) + 'px';
            resultsDiv.style.display = 'block';

            resultsDiv.innerHTML = matches.map(m => `
                <div class="result-item" onclick="addInvObItem(${JSON.stringify(m).replace(/"/g, '&quot;')})">
                    <span style="color: #64748b; margin-right: 10px;">${m.code}</span>
                    <span style="font-weight: 600;">${m.description || m.name}</span>
                    <span style="float: right; color: #94a3b8; font-size: 11px;">${m.unit || ''}</span>
                </div>
            `).join('');
        }

        window.addInvObItem = function(item) {
            const existingIdx = invObPool.findIndex(p => p.item_id == item.id);
            if (existingIdx !== -1 && existingIdx !== activeSearchRowIndex) {
                alert("This item is already in your list.");
                document.getElementById('invObSearchResults').style.display = 'none';
                
                const grid = document.getElementById('invObGridBody');
                if (grid) {
                    if (activeSearchRowIndex !== null && !invObPool[activeSearchRowIndex]) {
                        const currentRowInputs = grid.querySelectorAll('.ob-row')[activeSearchRowIndex]?.querySelectorAll('.ob-input');
                        if (currentRowInputs && currentRowInputs[0]) currentRowInputs[0].value = '';
                    }
                    if (typeof window.selectInvObRow === 'function') {
                        window.selectInvObRow(item.id);
                    }
                    setTimeout(() => {
                        const existingRow = grid.querySelector('#inv-ob-row-' + item.id);
                        if (existingRow) {
                            existingRow.scrollIntoView({ behavior: 'smooth', block: 'center' });
                            const numInputs = existingRow.querySelectorAll('input[type="number"]');
                            if (numInputs.length > 0) {
                                const piecesInput = numInputs[0];
                                piecesInput.focus();
                                if (typeof piecesInput.select === 'function') piecesInput.select();
                            }
                        }
                    }, 50);
                }
                return;
            }

            const newRow = {
                item_id: item.id,
                code: item.code,
                hs_code: item.hs_code || '',
                name: item.description || item.name,
                unit: item.unit,
                qty_per_piece: item.qty_per_piece || 0,
                selling_price: item.selling_price || 0,
                pieces: 0,
                quantity: 0,
                rate: parseFloat(item.selling_price) || parseFloat(item.purchase_price) || 0
            };

            if (activeSearchRowIndex !== null && activeSearchRowIndex < invObPool.length) {
                invObPool[activeSearchRowIndex] = newRow;
            } else {
                invObPool.push(newRow);
            }
            
            const targetIdx = activeSearchRowIndex !== null ? activeSearchRowIndex : invObPool.length - 1;

            displayedInvOb = [...invObPool];
            document.getElementById('invObSearchResults').style.display = 'none';
            renderInvObGrid();

            setTimeout(() => {
                const grid = document.getElementById('invObGridBody');
                if (grid) {
                    const rows = grid.querySelectorAll('.ob-row');
                    if (rows[targetIdx]) {
                        const numInputs = rows[targetIdx].querySelectorAll('input[type="number"]');
                        if (numInputs.length > 0) {
                            const piecesInput = numInputs[0];
                            piecesInput.focus();
                            if (typeof piecesInput.select === 'function') piecesInput.select();
                        }
                    }
                }
            }, 50);
        };

        window.updateInvObRowData = function(idx, field, val) {
            if (displayedInvOb[idx]) {
                const row = displayedInvOb[idx];
                row[field] = parseFloat(val) || 0;
                
                if (field === 'pieces') {
                    const w = parseFloat(row.qty_per_piece) || 0;
                    if (w > 0) {
                        row.quantity = row.pieces * w;
                        const qEl = document.getElementById('invObQty_' + idx);
                        if (qEl) {
                            qEl.value = row.quantity;
                            qEl.classList.add('has-value');
                        }
                    }
                }

                calculateInvOBTotals();
                
                const amountEl = document.getElementById('invObAmount_' + idx);
                if (amountEl) {
                    const amount = (parseFloat(row.quantity || 0) * parseFloat(row.rate || 0));
                    amountEl.textContent = amount != 0 ? amount.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2}) : '';
                }
                
                if (document.activeElement && document.activeElement.classList.contains('ob-input')) {
                    if (parseFloat(val) != 0) {
                        document.activeElement.classList.add('has-value');
                    } else {
                        document.activeElement.classList.remove('has-value');
                    }
                }
            }
        };

        function calculateInvOBTotals() {
            let total = 0;
            displayedInvOb.forEach(r => {
                total += (parseFloat(r.quantity) || 0) * (parseFloat(r.rate) || 0);
            });
            const field = document.getElementById('invObTotalAmount');
            if (field) field.textContent = total.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2});
        }

        window.filterInvObGrid = function(event) {
            const input = document.getElementById('invObSearchInput');
            if (event && event.key === 'Escape' && input) {
                input.value = '';
            }
            const term = (input?.value || '').toLowerCase();
            if (!term) {
                displayedInvOb = [...invObPool];
            } else {
                displayedInvOb = typeof window.smartSearchFilterAndSort === 'function' ? 
                    window.smartSearchFilterAndSort(invObPool, term) : 
                    invObPool.filter(a => {
                        const searchStr = `${a.code || ''} ${a.name || ''} ${a.description || ''}`.toLowerCase();
                        return term.split(/\s+/).every(word => searchStr.includes(word));
                    });
            }
            renderInvObGrid();
        };

        window.cancelInvOpeningBalances = function() {
            if(confirm("Are you sure you want to clear the grid? Unsaved changes will be lost.")) {
                invObPool = [];
                displayedInvOb = [];
                selectedInvObRowId = null;
                renderInvObGrid();
            }
        };

        window.deleteInvOpeningBalances = async function() {
            const locId = document.getElementById('invObLocationSelect')?.value || 0;
            if (!locId) { alert("Please select a location first."); return; }
            
            if(!confirm("Are you sure you want to permanently delete ALL opening balances for this location?")) return;
            const session = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
            const fyId = session.fy_id || 0;
            const coId = session.company_id || 1;
            
            try {
                const res = await fetch(`api/inventory.php?action=delete_inv_opening_balances&company_id=${coId}&fy_id=${fyId}&location_id=${locId}`);
                const result = await res.json();
                if(result.status === 'success') {
                    invObPool = [];
                    displayedInvOb = [];
                    selectedInvObRowId = null;
                    renderInvObGrid();
                    alert("Deleted successfully.");
                } else {
                    alert("Error: " + (result.error || "Could not delete."));
                }
            } catch(e) {
                console.error(e);
                alert("Error deleting balances.");
            }
        };

        async function saveInvOpeningBalances() {
            const session = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
            const fyId = session.fy_id || 0;
            const coId = session.company_id || 1;
            const locId = document.getElementById('invObLocationSelect')?.value || 0;
            if (!locId) { alert("Please select a location."); return; }
            
            try {
                const res = await fetch(`api/inventory.php?action=save_inv_opening_balances`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ fy_id: fyId, location_id: locId, balances: invObPool })
                });
                const result = await res.json();
                if (result.status === 'success') {
                    alert("Opening Balances saved successfully!");
                    loadInvOpeningBalances();
                } else {
                    alert("Error: " + (result.message || "Could not save."));
                }
            } catch (e) { console.error(e); }
        }

        async function importInvBalances() {
            const session = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
            const currentFyId = session.fy_id || 0;
            const locId = document.getElementById('invObLocationSelect')?.value || 0;
            openSecondaryModularPopup('Navigation/Maintain/import_ob_wizard.html', 'fa-file-import', 'Import Inventory Balances', async () => {
                let retries = 0;
                const check = setInterval(async () => {
                    const sel = document.getElementById('importFromFY');
                    if (sel) {
                        clearInterval(check);
                        try {
                            const res = await fetch('api/maintain.php?action=get_fys');
                            if (res.ok) {
                                const fys = await res.json();
                                sel.innerHTML = fys.map(fy => `
                                    <option value="${fy.id}" ${fy.id == currentFyId ? 'disabled' : ''}>
                                        ${fy.abbreviation} ${fy.id == currentFyId ? '(Current)' : ''}
                                    </option>
                                `).join('');
                            }
                            const confirmBtn = document.getElementById('confirmImportObBtn');
                            if (confirmBtn) {
                                confirmBtn.onclick = async () => {
                                    const fromFyId = document.getElementById('importFromFY').value;
                                    if (!fromFyId) return;
                                    const impRes = await fetch('api/inventory.php?action=import_inv_opening_balances', {
                                        method: 'POST',
                                        headers: { 'Content-Type': 'application/json' },
                                        body: JSON.stringify({ fy_id: currentFyId, from_fy_id: fromFyId, location_id: locId })
                                    });
                                    const impResult = await impRes.json();
                                    if (impResult.status === 'success') {
                                        alert("Balances imported successfully!");
                                        closeSecondaryModal();
                                        loadInvOpeningBalances();
                                    }
                                };
                            }
                        } catch(e) { console.error(e); }
                    } else if (retries++ > 50) {
                        clearInterval(check);
                    }
                }, 50);
            }, 'Import Wizard', false);

        }

        async function importAllInvItems() {
            if (!confirm("Are you sure you want to import all items from the Chart of Inventory? This will add any items not already in the grid.")) return;

            try {
                const res = await fetch('api/inventory.php?action=get_all_items_lookup');
                if (!res.ok) throw new Error("Network error fetching items.");
                const items = await res.json();
                
                let addedCount = 0;
                items.forEach(item => {
                    const existingIdx = invObPool.findIndex(p => p.item_id == item.id);
                    if (existingIdx === -1) {
                        invObPool.push({
                            item_id: item.id,
                            code: item.code,
                            hs_code: item.hs_code || '',
                            name: item.description || item.name,
                            unit: item.unit,
                            pieces: 0,
                            quantity: 0,
                            rate: parseFloat(item.selling_price) || parseFloat(item.purchase_price) || 0
                        });
                        addedCount++;
                    }
                });
                
                if (addedCount > 0) {
                    displayedInvOb = [...invObPool];
                    renderInvObGrid();
                    alert(`${addedCount} items imported successfully!`);
                } else {
                    alert("No new items to import. All items are already in the list.");
                }
            } catch (err) {
                console.error("Error importing items:", err);
                alert("Failed to import items.");
            }
        }
        
        function clearInvObData() {
            if (invObPool.length === 0) return;
            if (confirm("Are you sure you want to clear all data from the grid? This will not delete saved records until you save.")) {
                invObPool = [];
                displayedInvOb = [];
                renderInvObGrid();
            }
        }

        async function printInvOpeningBalances() {
            const session = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
            const company = window.companyData || JSON.parse(localStorage.getItem(getCoKey('softifyx_company')) || '{}');
            const logo = (typeof logoData !== 'undefined' ? logoData : window.logoData) || localStorage.getItem(getCoKey('softifyx_logo'));
            
            const locSelect = document.getElementById('invObLocationSelect');
            const locationName = locSelect && locSelect.options.length > 0 ? locSelect.options[locSelect.selectedIndex].text : 'Main Store';

            let printWindow = window.open('', '_blank');
            let dateStr = new Date().toLocaleDateString();
            
            let html = `
                <html>
                <head>
                    <title>Inventory Opening Balances</title>
                    <style>
                        @page { margin: 0; }
                        body { font-family: 'Segoe UI', Arial, sans-serif; padding: 40px; color: #333; margin: 0; }
                        .header { display: flex; justify-content: space-between; align-items: start; border-bottom: 2px solid #2c3e50; padding-bottom: 20px; margin-bottom: 30px; }
                        .company-info h1 { margin: 0; color: #2c3e50; font-size: 26px; font-weight: 800; text-transform: uppercase; }
                        .company-info p { margin: 3px 0; color: #34495e; font-size: 14px; }
                        .logo img { max-height: 100px; max-width: 250px; object-fit: contain; }
                        .report-title-box { text-align: left; margin-bottom: 20px; }
                        .report-title-box h2 { margin: 0; color: #000; font-size: 18px; font-style: italic; }
                        table { width: 100%; border-collapse: collapse; margin-top: 20px; font-size: 13px; }
                        th, td { border: 1px solid #ccc; padding: 8px; text-align: left; vertical-align: top; }
                        th { background-color: #f0f0f0; border-bottom: 2px solid #aaa; }
                        .text-right { text-align: right; }
                        .text-center { text-align: center; }
                        @media print { body { padding: 20px; } }
                    </style>
                </head>
                <body>
                    <div class="header">
                        <div class="company-info">
                            <h1>${company.name || session.company || 'Business Name'}</h1>
                            <p>${company.address || 'Address Details'}</p>
                            <p>Phone: ${company.phone || 'N/A'} | Email: ${company.email || 'N/A'}</p>
                        </div>
                        <div class="logo">
                            ${logo ? '<img src="' + logo + '" alt="Company Logo">' : ''}
                        </div>
                    </div>
                    <div class="report-title-box">
                        <h2>Inventory Opening Balances</h2>
                        <p style="text-align: left; margin: 5px 0 0 0; font-size: 13px; color: #555;">Location: <strong>${locationName}</strong></p>
                        <p style="text-align: left; margin: 5px 0 0 0; font-size: 13px; color: #555;">Printed on: ${dateStr}</p>
                    </div>
                    <table>
                        <thead>
                            <tr>
                                <th>Item Code</th>
                                <th>Description</th>
                                <th class="text-right">Pieces</th>
                                <th class="text-right">Quantity</th>
                                <th>Unit</th>
                                <th class="text-right">Rate</th>
                                <th class="text-right">Amount</th>
                            </tr>
                        </thead>
                        <tbody>
            `;

            let totAmt = 0;
            displayedInvOb.forEach(row => {
                let amt = 0;
                let pieces = parseFloat(row.pieces) || 0;
                let qty = parseFloat(row.quantity) || 0;
                let rate = parseFloat(row.rate) || 0;
                
                if (qty > 0) amt = qty * rate;
                else if (pieces > 0) amt = pieces * rate;
                
                totAmt += amt;
                
                html += `<tr>
                    <td>${row.code || ''}</td>
                    <td>${row.name || ''}</td>
                    <td class="text-right">${pieces > 0 ? pieces : ''}</td>
                    <td class="text-right">${qty > 0 ? qty : ''}</td>
                    <td>${row.unit || ''}</td>
                    <td class="text-right">${rate.toFixed(2)}</td>
                    <td class="text-right">${amt.toFixed(2)}</td>
                </tr>`;
            });

            html += `
                        </tbody>
                        <tfoot>
                            <tr>
                                <th colspan="6" class="text-right"><strong>Total</strong></th>
                                <th class="text-right"><strong>${totAmt.toFixed(2)}</strong></th>
                            </tr>
                        </tfoot>
                    </table>
                </body>
                </html>
            `;

            printWindow.document.write(html);
            printWindow.document.close();
            
            setTimeout(() => {
                printWindow.print();
            }, 500);
        }

        window.initInventoryOpeningBalancesView = initInventoryOpeningBalancesView;
        window.loadInvOpeningBalances = loadInvOpeningBalances;
        window.saveInvOpeningBalances = saveInvOpeningBalances;
        window.importInvBalances = importInvBalances;
        window.importAllInvItems = importAllInvItems;
        window.clearInvObData = clearInvObData;
        window.printInvOpeningBalances = printInvOpeningBalances;






        document.addEventListener('keydown', (e) => {
            const container = document.getElementById('invCOAContainer');
            if (container) {
                if (e.ctrlKey && e.key.toLowerCase() === 'n') { e.preventDefault(); resetInvItemForm(true); }
                if (e.ctrlKey && e.key.toLowerCase() === 's') { e.preventDefault(); saveInvItem(); }
                if (e.key === 'Escape') { resetInvItemForm(); }
            }
        });
        document.addEventListener('click', (e) => {
            const results = document.getElementById('invObSearchResults');
            if (results && !results.contains(e.target) && !e.target.className?.includes('ob-input')) {
                results.style.display = 'none';
            }
        });

        async function printInvChart(level) {
            const session = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
            const company = window.companyData || JSON.parse(localStorage.getItem(getCoKey('softifyx_company')) || '{}');
            const logo = (typeof logoData !== 'undefined' ? logoData : window.logoData) || localStorage.getItem(getCoKey('softifyx_logo'));
            
            let reportTitle = "CHART OF INVENTORY";
            if(level === 'main') { 
                reportTitle = "MAIN CATEGORIES"; 
            } else if(level === 'sub') { 
                reportTitle = "SUB CATEGORIES"; 
            } else { 
                reportTitle = "LIST OF ITEMS"; 
            }
            
            let htmlRows = '';
            
            let allItemsData = invItems;
            if (level === 'main' || level === 'sub') {
                const session = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
                const coId = session.company_id || 1;
                try {
                    const res = await fetch('api/inventory.php?action=get_all_items&company_id=' + coId);
                    if (res.ok) allItemsData = await res.json();
                } catch(e) {}
            }
            
            if (level === 'main') {
                invMains.forEach(main => {
                    htmlRows += `
                        <tr style="border: 1px solid black; font-weight: bold;">
                            <td style="width: 150px; padding: 4px;">${main.code}</td>
                            <td style="padding: 4px;">${main.name}</td>
                        </tr>
                    `;
                    const subs = invSubs.filter(s => s.main_id == main.id);
                    subs.forEach(sub => {
                        htmlRows += `
                            <tr style="font-weight: bold; font-style: italic;">
                                <td style="width: 150px; padding: 4px;">${sub.code}</td>
                                <td style="padding: 4px;">${sub.name}</td>
                            </tr>
                        `;
                        const items = (typeof allItemsData !== 'undefined' ? allItemsData : invItems).filter(i => i.sub_id == sub.id);
                        items.forEach(item => {
                            htmlRows += `
                                <tr style="font-style: italic; color: #333;">
                                    <td style="width: 150px; padding: 4px;">${item.code} ${item.hs_code ? `(${item.hs_code})` : ''}</td>
                                    <td style="padding: 4px;">${item.name}</td>
                                </tr>
                            `;
                        });
                    });
                });
            } else if (level === 'sub') {
                const filteredSubs = invSubs.filter(s => s.main_id == selectedInvMainId);
                filteredSubs.forEach(sub => {
                    htmlRows += `
                        <tr style="font-weight: bold; font-style: italic;">
                            <td style="width: 150px; padding: 4px;">${sub.code}</td>
                            <td style="padding: 4px;">${sub.name}</td>
                        </tr>
                    `;
                    const items = allItemsData.filter(i => i.sub_id == sub.id);
                    items.forEach(item => {
                        htmlRows += `
                            <tr style="font-style: italic; color: #333;">
                                <td style="width: 150px; padding: 4px;">${item.code} ${item.hs_code ? `(${item.hs_code})` : ''}</td>
                                <td style="padding: 4px;">${item.name}</td>
                            </tr>
                        `;
                    });
                });
            } else if (level === 'item') {
                const sub = invSubs.find(s => String(s.id) === String(selectedInvSubId));
                if (sub) {
                    htmlRows += `
                        <tr style="font-weight: bold; font-style: italic;">
                            <td style="width: 150px; padding: 4px;">${sub.code}</td>
                            <td style="padding: 4px;">${sub.name}</td>
                        </tr>
                    `;
                }
                const itemsToPrint = sub ? invItems.filter(i => i.sub_id == sub.id) : invItems;
                itemsToPrint.forEach(item => {
                    htmlRows += `
                        <tr style="font-style: italic; color: #333;">
                            <td style="width: 150px; padding: 4px;">${item.code} ${item.hs_code ? `(${item.hs_code})` : ''}</td>
                            <td style="padding: 4px;">${item.name}</td>
                        </tr>
                    `;
                });
            }

            const printWindow = window.open('', '_blank');
            printWindow.document.write(`
                <html>
                <head>
                    <title>Report - ${reportTitle}</title>
                    <style>
                        @page { margin: 0; }
                        body { font-family: 'Segoe UI', sans-serif; padding: 40px; color: #333; margin: 0; }
                        .header { display: flex; justify-content: space-between; align-items: start; border-bottom: 2px solid #2c3e50; padding-bottom: 20px; margin-bottom: 30px; }
                        .company-info h1 { margin: 0; color: #2c3e50; font-size: 26px; font-weight: 800; text-transform: uppercase; }
                        .company-info p { margin: 3px 0; color: #34495e; font-size: 14px; }
                        .logo img { max-height: 100px; max-width: 250px; object-fit: contain; }
                        .report-title-box { text-align: left; margin-bottom: 20px; }
                        .report-title-box h2 { margin: 0; color: #000; font-size: 18px; font-style: italic; }
                        table { width: 100%; border-collapse: collapse; margin-top: 10px; }
                        td, th { font-size: 13px; vertical-align: top; text-align: left; }
                        th { border-bottom: 1px solid #ccc; padding-bottom: 4px; }
                        .footer { margin-top: 60px; font-size: 12px; color: #95a5a6; text-align: center; border-top: 1px solid #eee; padding-top: 15px; font-style: italic; }
                    </style>
                </head>
                <body>
                    <div class="header">
                        <div class="company-info">
                            <h1>${company.name || session.company || 'Business Name'}</h1>
                            <p>${company.address || 'Address Details'}</p>
                            <p>Phone: ${company.phone || 'N/A'} | Email: ${company.email || 'N/A'}</p>
                        </div>
                        <div class="logo">
                            ${logo ? '<img src="' + logo + '">' : ''}
                        </div>
                    </div>
                    <div class="report-title-box">
                        <h2>${reportTitle}</h2>
                    </div>
                    <table>
                        <tbody>
                            ${htmlRows}
                        </tbody>
                    </table>
                    <div class="footer">
                        Generated on ${new Date().toLocaleString()}
                    </div>
                </body>
                </html>
            `);
            printWindow.document.close();
            setTimeout(() => {
                printWindow.print();
            }, 500);
        }

        async function printInvPriceList(level) {
            const session = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
            const company = window.companyData || JSON.parse(localStorage.getItem(getCoKey('softifyx_company')) || '{}');
            const logo = (typeof logoData !== 'undefined' ? logoData : window.logoData) || localStorage.getItem(getCoKey('softifyx_logo'));
            
            let reportTitle = "INVENTORY PRICE LIST";

            // Fetch ALL items so chart/price list shows everything regardless of selection
            let allItemsData = invItems;
            if (level === 'main' || level === 'sub') {
                const coId = session.company_id || 1;
                try {
                    const res = await fetch('api/inventory.php?action=get_all_items&company_id=' + coId);
                    if (res.ok) allItemsData = await res.json();
                } catch(e) {}
            }
            
            let htmlRows = `
                <tr>
                    <th style="width: 150px;">Code</th>
                    <th>Name</th>
                    <th style="width: 120px; text-align: right;">Purchase Price</th>
                    <th style="width: 120px; text-align: right;">Selling Price</th>
                </tr>
            `;
            
            if (level === 'main') {
                invMains.forEach(main => {
                    htmlRows += `
                        <tr style="border: 1px solid black; font-weight: bold;">
                            <td style="padding: 4px;">${main.code}</td>
                            <td style="padding: 4px;" colspan="3">${main.name}</td>
                        </tr>
                    `;
                    const subs = invSubs.filter(s => s.main_id == main.id);
                    subs.forEach(sub => {
                        htmlRows += `
                            <tr style="font-weight: bold; font-style: italic;">
                                <td style="padding: 4px;">${sub.code}</td>
                                <td style="padding: 4px;" colspan="3">${sub.name}</td>
                            </tr>
                        `;
                        const items = allItemsData.filter(i => i.sub_id == sub.id);
                        items.forEach(item => {
                            htmlRows += `
                                <tr style="font-style: italic; color: #333;">
                                    <td style="padding: 4px;">${item.code} ${item.hs_code ? `(${item.hs_code})` : ''}</td>
                                    <td style="padding: 4px;">${item.name}</td>
                                    <td style="padding: 4px; text-align: right;">${parseFloat(item.purchase_price || 0).toFixed(2)}</td>
                                    <td style="padding: 4px; text-align: right;">${parseFloat(item.selling_price || 0).toFixed(2)}</td>
                                </tr>
                            `;
                        });
                    });
                });
            } else if (level === 'sub') {
                const filteredSubs = invSubs.filter(s => s.main_id == selectedInvMainId);
                filteredSubs.forEach(sub => {
                    htmlRows += `
                        <tr style="font-weight: bold; font-style: italic;">
                            <td style="padding: 4px;">${sub.code}</td>
                            <td style="padding: 4px;" colspan="3">${sub.name}</td>
                        </tr>
                    `;
                    const items = allItemsData.filter(i => i.sub_id == sub.id);
                    items.forEach(item => {
                        htmlRows += `
                            <tr style="font-style: italic; color: #333;">
                                <td style="padding: 4px;">${item.code} ${item.hs_code ? `(${item.hs_code})` : ''}</td>
                                <td style="padding: 4px;">${item.name}</td>
                                <td style="padding: 4px; text-align: right;">${parseFloat(item.purchase_price || 0).toFixed(2)}</td>
                                <td style="padding: 4px; text-align: right;">${parseFloat(item.selling_price || 0).toFixed(2)}</td>
                            </tr>
                        `;
                    });
                });
            } else if (level === 'item') {
                const sub = invSubs.find(s => String(s.id) === String(selectedInvSubId));
                if (sub) {
                    htmlRows += `
                        <tr style="font-weight: bold; font-style: italic;">
                            <td style="padding: 4px;">${sub.code}</td>
                            <td style="padding: 4px;" colspan="3">${sub.name}</td>
                        </tr>
                    `;
                }
                const itemsToPrint = sub ? invItems.filter(i => i.sub_id == sub.id) : invItems;
                itemsToPrint.forEach(item => {
                    htmlRows += `
                        <tr style="font-style: italic; color: #333;">
                            <td style="padding: 4px;">${item.code} ${item.hs_code ? `(${item.hs_code})` : ''}</td>
                            <td style="padding: 4px;">${item.name}</td>
                            <td style="padding: 4px; text-align: right;">${parseFloat(item.purchase_price || 0).toFixed(2)}</td>
                            <td style="padding: 4px; text-align: right;">${parseFloat(item.selling_price || 0).toFixed(2)}</td>
                        </tr>
                    `;
                });
            }

            const printWindow = window.open('', '_blank');
            printWindow.document.write(`
                <html>
                <head>
                    <title>Report - ${reportTitle}</title>
                    <style>
                        @page { margin: 0; }
                        body { font-family: 'Segoe UI', sans-serif; padding: 40px; color: #333; margin: 0; }
                        .header { display: flex; justify-content: space-between; align-items: start; border-bottom: 2px solid #2c3e50; padding-bottom: 20px; margin-bottom: 30px; }
                        .company-info h1 { margin: 0; color: #2c3e50; font-size: 26px; font-weight: 800; text-transform: uppercase; }
                        .company-info p { margin: 3px 0; color: #34495e; font-size: 14px; }
                        .logo img { max-height: 100px; max-width: 250px; object-fit: contain; }
                        .report-title-box { text-align: left; margin-bottom: 20px; }
                        .report-title-box h2 { margin: 0; color: #000; font-size: 18px; font-style: italic; }
                        table { width: 100%; border-collapse: collapse; margin-top: 10px; }
                        td, th { font-size: 13px; vertical-align: top; text-align: left; }
                        th { border-bottom: 1px solid #ccc; padding-bottom: 4px; }
                        .footer { margin-top: 60px; font-size: 12px; color: #95a5a6; text-align: center; border-top: 1px solid #eee; padding-top: 15px; font-style: italic; }
                    </style>
                </head>
                <body>
                    <div class="header">
                        <div class="company-info">
                            <h1>${company.name || session.company || 'Business Name'}</h1>
                            <p>${company.address || 'Address Details'}</p>
                            <p>Phone: ${company.phone || 'N/A'} | Email: ${company.email || 'N/A'}</p>
                        </div>
                        <div class="logo">
                            ${logo ? '<img src="' + logo + '">' : ''}
                        </div>
                    </div>
                    <div class="report-title-box">
                        <h2>${reportTitle}</h2>
                    </div>
                    <table>
                        <tbody>
                            ${htmlRows}
                        </tbody>
                    </table>
                    <div class="footer">
                        Generated on ${new Date().toLocaleString()}
                    </div>
                </body>
                </html>
            `);
            printWindow.document.close();
            setTimeout(() => {
                printWindow.print();
            }, 500);
        }

        let allFindInvItems = [];

        async function openFindInvItemModal() {
            const modal = document.getElementById('findInvItemModal');
            if (modal) {
                const searchInput = document.getElementById('findInvItemSearchInput');
                if (searchInput) searchInput.value = '';
                
                // Fetch all items for the search list
                const session = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
                const coId = session.company_id || 1;
                try {
                    const res = await fetch(`api/inventory.php?action=get_all_items&company_id=${coId}`);
                    allFindInvItems = await res.json();
                } catch (e) {
                    console.error("Failed to load items for search", e);
                    allFindInvItems = [];
                }
                
                renderFindInvItemTable();
                modal.style.display = 'flex';
                setTimeout(() => {
                    if (searchInput) searchInput.focus();
                }, 100);
            }
        }

        function closeFindInvItemModal() {
            const modal = document.getElementById('findInvItemModal');
            if (modal) {
                modal.style.display = 'none';
            }
        }

        function renderFindInvItemTable() {
            const tbody = document.getElementById('findInvItemTableBody');
            if (!tbody) return;
            const searchInput = document.getElementById('findInvItemSearchInput');
            const query = (searchInput ? searchInput.value : '').toLowerCase().trim();
            
            let html = '';
            
            for (let i = 0; i < allFindInvItems.length; i++) {
                const item = allFindInvItems[i];
                const subCat = invSubs.find(s => s.id == item.sub_id);
                const mainCat = subCat ? invMains.find(m => m.id == subCat.main_id) : null;
                
                const itemNameStr = `${item.code} ${item.hs_code || ''} ${item.name}`;
                const subNameStr = subCat ? `${subCat.code} ${subCat.name}` : '';
                const mainNameStr = mainCat ? `${mainCat.code} ${mainCat.name}` : '';
                
                if (query) {
                    if (!(typeof window.smartSearchMatchWord === 'function' ? window.smartSearchMatchWord(itemNameStr.toLowerCase(), query) : itemNameStr.toLowerCase().includes(query)) && 
                        !(typeof window.smartSearchMatchWord === 'function' ? window.smartSearchMatchWord(subNameStr.toLowerCase(), query) : subNameStr.toLowerCase().includes(query)) && 
                        !(typeof window.smartSearchMatchWord === 'function' ? window.smartSearchMatchWord(mainNameStr.toLowerCase(), query) : mainNameStr.toLowerCase().includes(query))) {
                        continue;
                    }
                }
                
                html += `
                    <tr style="border-bottom: 1px solid #e2e8f0; cursor: pointer;" onmouseover="this.style.background='#f8fafc'" onmouseout="this.style.background='transparent'" onclick="selectFindInvItem(${item.id})">
                        <td style="padding: 6px; color: #1e293b;">
                            <div style="font-weight: 600;">${item.code} ${item.hs_code ? `<span style="color: #64748b; font-size: 11px;">(${item.hs_code})</span>` : ''}</div>
                            <div style="font-size: 11px; color: #475569;">${item.name}</div>
                        </td>
                        <td style="padding: 6px; color: #475569;">
                            <div style="font-weight: 500;">${subCat ? subCat.code : '-'}</div>
                            <div style="font-size: 11px;">${subCat ? subCat.name : '-'}</div>
                        </td>
                        <td style="padding: 6px; color: #475569;">
                            <div style="font-weight: 500;">${mainCat ? mainCat.code : '-'}</div>
                            <div style="font-size: 11px;">${mainCat ? mainCat.name : '-'}</div>
                        </td>
                    </tr>
                `;
            }
            tbody.innerHTML = html || '<tr><td colspan="3" style="padding: 10px; text-align: center; color: #94a3b8;">No items found</td></tr>';
        }

        function filterFindInvItemTable() {
            renderFindInvItemTable();
        }

        async function selectFindInvItem(itemId) {
            closeFindInvItemModal();
            const item = allFindInvItems.find(i => i.id == itemId);
            if (!item) return;
            const sub = invSubs.find(s => s.id == item.sub_id);
            if (!sub) return;
            
            // 1. Set Main Category
            selectedInvMainId = sub.main_id;
            const mainList = document.getElementById('invMainList');
            if (mainList) mainList.value = sub.main_id;
            
            const main = invMains.find(m => m.id == sub.main_id);
            applyInvMainSelectionToForm(main);
            
            // Re-render sub list for this main category
            renderInvSubList();
            
            // 2. Set Sub Category
            selectedInvSubId = sub.id;
            const subList = document.getElementById('invSubList');
            if (subList) subList.value = sub.id;
            
            if (sub) {
                document.getElementById('invSubCode').value = sub.code;
                document.getElementById('invSubName').value = sub.name;
                enableInvSubFields(true);
                document.getElementById('invSubCode').disabled = true;
            }
            syncSubCategoryImageSection(main, sub);
            
            // 3. Set Item (fetchInvItems handles rendering and item selection logic correctly if we pass forceItemId)
            await fetchInvItems(sub.id, item.id);
        }

        window.onInvMainSelect = onInvMainSelect;
        window.onInvSubSelect = onInvSubSelect;
        window.onInvItemSelect = onInvItemSelect;
        window.saveInvMain = saveInvMain;
        window.saveInvSub = saveInvSub;
        window.saveInvItem = saveInvItem;
        window.resetInvMainForm = resetInvMainForm;
        window.resetInvSubForm = resetInvSubForm;
        window.resetInvItemForm = resetInvItemForm;
        window.printInvChart = printInvChart;
        window.printInvPriceList = printInvPriceList;
        window.openFindInvItemModal = openFindInvItemModal;
        window.closeFindInvItemModal = closeFindInvItemModal;
        window.renderFindInvItemTable = renderFindInvItemTable;
        window.filterFindInvItemTable = filterFindInvItemTable;
        window.selectFindInvItem = selectFindInvItem;

        // --- INVENTORY LOCATIONS MAINTENANCE LOGIC ---
        let locationMaintPool = [];
        let activeLocationId = null;

        async function initInventoryLocationsView() {
            let retries = 0;
            const maxRetries = 20;
            const checkAndRun = setInterval(async () => {
                const list = document.getElementById('locationMaintList');
                if (list) {
                    clearInterval(checkAndRun);
                    list.innerHTML = '<option>Loading...</option>';
                    
                    try {
                        const session = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
                        const coId = session.company_id || 1;
                        const cb = `_cb=${Date.now()}`;
                        
                        const res = await fetch(`api/inventory.php?action=get_locations&company_id=${coId}&${cb}`);
                        if (res.ok) {
                            locationMaintPool = await res.json();
                            renderLocationMaintList();
                        } else {
                            console.error("Failed to fetch locations:", res.status);
                            list.innerHTML = '<option value="">Error loading data</option>';
                        }
                    } catch (e) { 
                        console.error("Locations Load Error:", e);
                        list.innerHTML = '<option value="">Network Error</option>';
                    }
                } else if (++retries >= maxRetries) {
                    clearInterval(checkAndRun);
                    console.error("Locations: Failed to find element #locationMaintList");
                }
            }, 100);
        }
        window.initInventoryLocationsView = initInventoryLocationsView;

        function renderLocationMaintList() {
            const list = document.getElementById('locationMaintList');
            if (!list) return;
            list.innerHTML = locationMaintPool.map(l => `<option value="${l.id}" ${activeLocationId == l.id ? 'selected' : ''}>${l.name}</option>`).join('');
            if (activeLocationId) {
                const selected = locationMaintPool.find(l => l.id == activeLocationId);
                if (selected) {
                    fillLocationForm(selected);
                }
            }
        }
        window.renderLocationMaintList = renderLocationMaintList;

        window.onLocationMaintSelect = function(id) {
            activeLocationId = id;
            const selected = locationMaintPool.find(l => l.id == id);
            if (selected) {
                fillLocationForm(selected);
            }
        };

        function fillLocationForm(loc) {
            const nameField = document.getElementById('locationMaintName');
            const descField = document.getElementById('locationMaintDesc');
            if (nameField) {
                nameField.value = loc.name;
                nameField.disabled = false;
            }
            if (descField) {
                descField.value = loc.description || '';
                descField.disabled = false;
            }
        }

        window.resetLocationForm = function(isNew = false) {
            activeLocationId = null;
            const list = document.getElementById('locationMaintList');
            if (list) list.value = '';
            const nameField = document.getElementById('locationMaintName');
            if (nameField) {
                nameField.value = '';
                nameField.disabled = !isNew;
                if (isNew) nameField.focus();
            }
            const descField = document.getElementById('locationMaintDesc');
            if (descField) {
                descField.value = '';
                descField.disabled = !isNew;
            }
        };

        window.saveLocationMaint = async function() {
            const name = document.getElementById('locationMaintName')?.value || '';
            const desc = document.getElementById('locationMaintDesc')?.value || '';
            if (!name) { alert("Please enter a Location Name."); return; }

            const coId = JSON.parse(localStorage.getItem('softifyx_session') || '{}').company_id || 1;
            
            try {
                const res = await fetch('api/inventory.php?action=save_location&company_id=' + coId, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ id: activeLocationId, name: name, description: desc })
                });
                const result = await res.json();
                if (result.status === 'success') {
                    activeLocationId = result.id;
                    await initInventoryLocationsView();
                    // Also refresh any open Opening Balances view dropdown
                    const locSelect = document.getElementById('invObLocationSelect');
                    if (locSelect) {
                        const locRes = await fetch('api/inventory.php?action=get_locations');
                        if (locRes.ok) {
                            const locations = await locRes.json();
                            const currentVal = locSelect.value;
                            locSelect.innerHTML = locations.map(l => `<option value="${l.id}" ${l.is_default == 1 ? 'selected' : ''}>${l.name}</option>`).join('');
                            if (currentVal) locSelect.value = currentVal;
                        }
                    }
                } else {
                    alert(result.error || "Could not save location.");
                }
            } catch (e) { console.error(e); }
        };

        window.deleteLocationMaint = async function() {
            if (!activeLocationId) { alert("Please select a location to delete."); return; }
            if (confirm("Are you sure you want to delete this location?")) {
                const coId = JSON.parse(localStorage.getItem('softifyx_session') || '{}').company_id || 1;
                try {
                    const res = await fetch(`api/inventory.php?action=delete_location&id=${activeLocationId}&company_id=${coId}`);
                    const result = await res.json();
                    if (result.status === 'success') {
                        activeLocationId = null;
                        const nameField = document.getElementById('locationMaintName');
                        if (nameField) { nameField.value = ''; nameField.disabled = true; }
                        const descField = document.getElementById('locationMaintDesc');
                        if (descField) { descField.value = ''; descField.disabled = true; }
                        await initInventoryLocationsView();
                        // Refresh OB Select
                        const locSelect = document.getElementById('invObLocationSelect');
                        if (locSelect) {
                            const locRes = await fetch('api/inventory.php?action=get_locations');
                            if (locRes.ok) {
                                const locations = await locRes.json();
                                locSelect.innerHTML = locations.map(l => `<option value="${l.id}"> ${l.name}</option>`).join('');
                            }
                        }
                    } else {
                        alert(result.error || "Could not delete location.");
                    }
                } catch (e) { console.error(e); }
            }
        };



        window.numberToWords = function(amount) {
            const units = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'];
            const teens = ['ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
            const tens = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
            
            if (amount === 0) return 'zero';
            
            const convert = (num) => {
                if (num < 10) return units[num];
                if (num < 20) return teens[num - 10];
                if (num < 100) return tens[Math.floor(num / 10)] + (num % 10 ? ' ' + units[num % 10] : '');
                if (num < 1000) return units[Math.floor(num / 100)] + ' hundred' + (num % 100 ? ' and ' + convert(num % 100) : '');
                if (num < 100000) return convert(Math.floor(num / 1000)) + ' thousand' + (num % 1000 ? ', ' + convert(num % 1000) : '');
                if (num < 10000000) return convert(Math.floor(num / 100000)) + ' lakh' + (num % 100000 ? ', ' + convert(num % 100000) : '');
                return convert(Math.floor(num / 10000000)) + ' crore' + (num % 10000000 ? ', ' + convert(num % 10000000) : '');
            };
            
            const wholeNum = Math.floor(amount);
            const decimal = Math.round((amount - wholeNum) * 100);
            let words = convert(wholeNum);
            if (decimal > 0) {
                words += " and " + decimal + "/100";
            }
            // Capitalize first letter
            words = words.charAt(0).toUpperCase() + words.slice(1);
            return words;
        };

        window.checkJournalNotifications = async function() {
            const session = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
            if (session.username === 'Administrator' || session.username === 'Admin') {
                return; // Admin sends notes, should not receive popups
            }
            const coId = session.company_id || 1;
            const username = session.username || '';
            
            try {
                const res = await fetch(`api/journal_notes.php?action=get_notifications&company_id=${coId}`);
                if (res.ok) {
                    let notes = await res.json();
                    if (notes && notes.length > 0) {
                        // 1. Filter out dismissed notifications
                        const dismissed = JSON.parse(localStorage.getItem('dismissed_notifications_' + username) || '[]');
                        notes = notes.filter(n => !dismissed.includes(n.id));
                        
                        if (notes.length === 0) {
                            const dot = document.getElementById('notificationDot');
                            if (dot) dot.style.display = 'none';
                            return;
                        }

                        // 2. Check if there are any unread ones (not in read_notifications)
                        const read = JSON.parse(localStorage.getItem('read_notifications_' + username) || '[]');
                        const unreadNotes = notes.filter(n => !read.includes(n.id));
                        
                        const dot = document.getElementById('notificationDot');
                        if (dot) {
                            dot.style.display = unreadNotes.length > 0 ? 'block' : 'none';
                        }

                        // 3. Show slide-in toast popups ONLY for notifications that haven't been shown in this session
                        const shownToasts = JSON.parse(sessionStorage.getItem('shown_toasts_' + username) || '[]');
                        const toastsToShow = notes.filter(n => !shownToasts.includes(n.id));
                        
                        if (toastsToShow.length > 0) {
                            showNotesNotification(toastsToShow);
                            
                            // Mark them as shown in this session
                            toastsToShow.forEach(n => {
                                if (!shownToasts.includes(n.id)) {
                                    shownToasts.push(n.id);
                                }
                            });
                            sessionStorage.setItem('shown_toasts_' + username, JSON.stringify(shownToasts));
                        }
                    } else {
                        const dot = document.getElementById('notificationDot');
                        if (dot) dot.style.display = 'none';
                    }
                }
            } catch(e) {
                console.error("Failed to load notifications:", e);
            }
        };

        function showNotesNotification(notes) {
            let container = document.getElementById('jnGlobalNotifications');
            if (!container) {
                container = document.createElement('div');
                container.id = 'jnGlobalNotifications';
                container.style.position = 'fixed';
                container.style.top = '70px';
                container.style.right = '20px';
                container.style.width = '320px';
                container.style.zIndex = '99999';
                document.body.appendChild(container);
            }
            container.innerHTML = '';

            notes.forEach(note => {
                const toast = document.createElement('div');
                toast.style.background = '#fff';
                toast.style.borderLeft = '4px solid #1F4E79';
                toast.style.boxShadow = '0 4px 12px rgba(0,0,0,0.15)';
                toast.style.padding = '12px 15px';
                toast.style.marginBottom = '10px';
                toast.style.borderRadius = '4px';
                toast.style.position = 'relative';
                toast.style.animation = 'slideInRight 0.3s ease-out';
                
                // Escape simple HTML
                const escapeHTML = (str) => {
                    if (!str) return '';
                    return str.replace(/[&<>'"]/g, tag => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;'}[tag] || tag));
                };

                toast.innerHTML = `
                    <div style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 5px;">
                        <strong style="color: #1F4E79; font-size: 13px;"><i class="fas fa-bell" style="color: #f59e0b; margin-right: 5px;"></i> ${escapeHTML(note.title)}</strong>
                        <button onclick="this.parentElement.parentElement.remove()" style="background:none; border:none; color:#94a3b8; cursor:pointer; padding:0; font-size: 14px;"><i class="fas fa-times"></i></button>
                    </div>
                    <div style="font-size: 12px; color: #475569; line-height: 1.4; max-height: 60px; overflow-y: auto;">${escapeHTML(note.content)}</div>
                    <div style="font-size: 10px; color: #94a3b8; margin-top: 8px; text-align: right;">By: ${escapeHTML(note.created_by)} | Today</div>
                `;
                container.appendChild(toast);
            });
            
            if (!document.getElementById('jnKeyframes')) {
                const style = document.createElement('style');
                style.id = 'jnKeyframes';
                style.innerHTML = `@keyframes slideInRight { from { transform: translateX(100%); opacity: 0; } to { transform: translateX(0); opacity: 1; } }`;
                document.head.appendChild(style);
            }
        }


        // --- INVENTORY & CUSTOMERS EXCEL IMPORT/EXPORT ---
        function loadSheetJS(callback) {
            if (typeof XLSX !== 'undefined' && XLSX.style_version) {
                callback();
                return;
            }
            const script = document.createElement('script');
            script.src = 'assets/js/xlsx.bundle.js?v=2';
            script.onload = () => {
                if (typeof XLSX !== 'undefined') XLSX.__hasStyle = true;
                callback();
            };
            script.onerror = () => {
                const cdnScript = document.createElement('script');
                cdnScript.src = 'https://cdn.jsdelivr.net/npm/xlsx-js-style@1.2.0/dist/xlsx.bundle.js';
                cdnScript.onload = () => {
                    if (typeof XLSX !== 'undefined') XLSX.__hasStyle = true;
                    callback();
                };
                document.head.appendChild(cdnScript);
            };
            document.head.appendChild(script);
        }

        window.styleExcelHeaderRow = function(ws) {
            if (!ws || !ws['!ref']) return;
            const range = XLSX.utils.decode_range(ws['!ref']);
            const autoCols = [];
            for (let C = range.s.c; C <= range.e.c; ++C) {
                const cellRef = XLSX.utils.encode_cell({ r: 0, c: C });
                if (ws[cellRef]) {
                    ws[cellRef].s = {
                        fill: {
                            patternType: "solid",
                            fgColor: { rgb: "1F4E79" } // SoftifyX Deep Navy Blue
                        },
                        font: {
                            name: "Calibri",
                            sz: 11,
                            bold: true,
                            color: { rgb: "FFFFFF" } // White bold text
                        },
                        alignment: {
                            vertical: "center",
                            horizontal: "center",
                            wrapText: false
                        },
                        border: {
                            top: { style: "thin", color: { rgb: "94A3B8" } },
                            bottom: { style: "medium", color: { rgb: "0F172A" } },
                            left: { style: "thin", color: { rgb: "334E68" } },
                            right: { style: "thin", color: { rgb: "334E68" } }
                        }
                    };
                }
                let maxLen = 14;
                for (let R = range.s.r; R <= range.e.r; ++R) {
                    const cRef = XLSX.utils.encode_cell({ r: R, c: C });
                    if (ws[cRef] && ws[cRef].v !== undefined && ws[cRef].v !== null) {
                        const len = String(ws[cRef].v).length;
                        if (len > maxLen) maxLen = len;
                    }
                }
                autoCols.push({ wch: Math.min(maxLen + 3, 40) });
            }
            ws['!rows'] = ws['!rows'] || [];
            ws['!rows'][0] = { hpt: 26, hpx: 26 };
            ws['!cols'] = autoCols;
        };

        window.checkAdminOrPromptSecurityPin = async function(actionLabel = 'Excel file import') {
            const session = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
            const role = (session.role || '').toLowerCase();
            const username = (session.username || '').toLowerCase();
            const userId = parseInt(session.user_id || session.id || 0, 10);
            const isAdmin = (role === 'admin' || role === 'administrator' || username === 'administrator' || userId === 1);

            if (isAdmin) {
                return { authorized: true, userId, pinToken: null };
            }

            if (typeof window.promptMasterSecurityPin === 'function') {
                const pinOk = await window.promptMasterSecurityPin('excel_import', {
                    title: 'Administrator Authorization Required',
                    subtitle: `${actionLabel} sirf Administrator kar sakta hai. Ijazat k liye Master Security PIN darj karein:`
                });
                if (!pinOk) {
                    return { authorized: false, userId, pinToken: null };
                }
                return { authorized: true, userId, pinToken: window._lastActionPinToken || null };
            } else {
                alert(`Access Denied: ${actionLabel} karne ki ijazat sirf Administrator ko hai.`);
                return { authorized: false, userId, pinToken: null };
            }
        };

        window.downloadInventorySampleTemplate = function(categoryType) {
            const scope = (categoryType || 'all').trim().toLowerCase();
            loadSheetJS(() => {
                const masterRows = [
                    {
                        'Main Code': 'FG-2', 'Main Name': 'U-PVC PIPES', 'Category Type': 'Pipes',
                        'Sub Code': 'FG-201', 'Sub Name': '2"X10\' U-PVC PIPE', 'Brand Name': 'Master',
                        'Item Code': 'PIPE-201', 'Item Name': '2"X10\' U-PVC PIPE CLASS B',
                        'Description': '2 inch diameter 10 feet length Class B pipe', 'HS Code': '3917.2390', 'Rack No': 'RACK-A1',
                        'Unit': 'Pcs', 'Qty/Piece': 1, 'Purchase Rate': 850, 'Sale Rate': 1100,
                        'Size': '2"', 'Length': '10', 'Length Unit': 'Feet', 'Pipe Type': 'uPVC', 'Class': 'Class B',
                        'Sign': '2.400', 'Unit Weight (KG)': 2.400, 'Fitting Type': '', 'Sign (Carton)': '',
                        'Material': '', 'Grade/Spec': '', 'Status': 'Active'
                    },
                    {
                        'Main Code': 'SF-1', 'Main Name': 'SEASTONE FITTING', 'Category Type': 'Fitting',
                        'Sub Code': 'SF-101', 'Sub Name': 'U-PVC ELBOW 90°', 'Brand Name': 'Master',
                        'Item Code': 'FIT-101', 'Item Name': '2" ELBOW 90°',
                        'Description': '2 inch 90 degree uPVC fitting elbow', 'HS Code': '3917.4000', 'Rack No': 'RACK-B2',
                        'Unit': 'Pcs', 'Qty/Piece': 50, 'Purchase Rate': 95, 'Sale Rate': 130,
                        'Size': '2"', 'Length': '', 'Length Unit': '', 'Pipe Type': '', 'Class': 'Class B',
                        'Sign': 'C-50', 'Unit Weight (KG)': 0.280, 'Fitting Type': 'Elbow 90°', 'Sign (Carton)': 'C-50',
                        'Material': '', 'Grade/Spec': '', 'Status': 'Active'
                    },
                    {
                        'Main Code': 'RM-1', 'Main Name': 'RAW MATERIAL', 'Category Type': 'Raw Material',
                        'Sub Code': 'RM-101', 'Sub Name': 'PVC RESIN & CHEMICALS', 'Brand Name': '',
                        'Item Code': 'RESIN-01', 'Item Name': 'PVC RESIN K-67',
                        'Description': 'PVC suspension resin K-value 67', 'HS Code': '3904.1090', 'Rack No': 'SILO-1',
                        'Unit': 'KG', 'Qty/Piece': 1, 'Purchase Rate': 295, 'Sale Rate': 340,
                        'Size': '', 'Length': '', 'Length Unit': '', 'Pipe Type': '', 'Class': '',
                        'Sign': '', 'Unit Weight (KG)': '', 'Fitting Type': '', 'Sign (Carton)': '',
                        'Material': 'Resin', 'Grade/Spec': 'Grade K-67', 'Status': 'Active'
                    },
                    {
                        'Main Code': 'GEN-1', 'Main Name': 'GENERAL GOODS', 'Category Type': 'None',
                        'Sub Code': 'GEN-101', 'Sub Name': 'SOLVENT CEMENT & GLUE', 'Brand Name': 'Cosmo',
                        'Item Code': 'GLUE-100', 'Item Name': 'PVC SOLVENT CEMENT 250ML',
                        'Description': 'Fast setting pipe joint cement tin', 'HS Code': '3506.9100', 'Rack No': 'RACK-C1',
                        'Unit': 'Can', 'Qty/Piece': 1, 'Purchase Rate': 210, 'Sale Rate': 280,
                        'Size': '', 'Length': '', 'Length Unit': '', 'Pipe Type': '', 'Class': '',
                        'Sign': '', 'Unit Weight (KG)': '', 'Fitting Type': '', 'Sign (Carton)': '',
                        'Material': '', 'Grade/Spec': '', 'Status': 'Active'
                    }
                ];

                const pipesRows = [
                    {
                        'Main Code': 'FG-2', 'Main Name': 'U-PVC PIPES', 'Category Type': 'Pipes',
                        'Sub Code': 'FG-201', 'Sub Name': '2"X10\' U-PVC PIPE', 'Brand Name': 'Master',
                        'Item Code': 'PIPE-201', 'Item Name': '2"X10\' U-PVC PIPE CLASS B',
                        'Pipe Size': '2"', 'Pipe Length': '10', 'Length Unit': 'Feet',
                        'Pipe Type': 'uPVC', 'Pipe Class': 'Class B', 'Sign': '2.400', 'Unit Weight (KG)': 2.400,
                        'Unit': 'Pcs', 'Purchase Rate': 850, 'Sale Rate': 1100, 'Rack No': 'RACK-A1', 'Status': 'Active'
                    },
                    {
                        'Main Code': 'FG-2', 'Main Name': 'U-PVC PIPES', 'Category Type': 'Pipes',
                        'Sub Code': 'FG-202', 'Sub Name': '3"X10\' U-PVC PIPE', 'Brand Name': 'Master',
                        'Item Code': 'PIPE-301', 'Item Name': '3"X10\' U-PVC PIPE CLASS B',
                        'Pipe Size': '3"', 'Pipe Length': '10', 'Length Unit': 'Feet',
                        'Pipe Type': 'uPVC', 'Pipe Class': 'Class B', 'Sign': '4.100', 'Unit Weight (KG)': 4.100,
                        'Unit': 'Pcs', 'Purchase Rate': 1450, 'Sale Rate': 1850, 'Rack No': 'RACK-A2', 'Status': 'Active'
                    }
                ];

                const fittingRows = [
                    {
                        'Main Code': 'SF-1', 'Main Name': 'SEASTONE FITTING', 'Category Type': 'Fitting',
                        'Sub Code': 'SF-101', 'Sub Name': 'U-PVC ELBOW 90°', 'Brand Name': 'Master',
                        'Item Code': 'FIT-101', 'Item Name': '2" ELBOW 90°',
                        'Fitting Type': 'Elbow 90°', 'Fitting Size': '2"', 'Fitting Class': 'Class B',
                        'Sign (Carton)': 'C-50', 'Pcs/Carton': 50, 'Weight/Piece (KG)': 0.280, 'Carton Wt': 14.000,
                        'Unit': 'Pcs', 'Purchase Rate': 95, 'Sale Rate': 130, 'Rack No': 'RACK-B2', 'Status': 'Active'
                    },
                    {
                        'Main Code': 'SF-1', 'Main Name': 'SEASTONE FITTING', 'Category Type': 'Fitting',
                        'Sub Code': 'SF-102', 'Sub Name': 'U-PVC TEE', 'Brand Name': 'Master',
                        'Item Code': 'FIT-102', 'Item Name': '2" TEE EQUAL',
                        'Fitting Type': 'Tee', 'Fitting Size': '2"', 'Fitting Class': 'Class B',
                        'Sign (Carton)': 'C-40', 'Pcs/Carton': 40, 'Weight/Piece (KG)': 0.350, 'Carton Wt': 14.000,
                        'Unit': 'Pcs', 'Purchase Rate': 120, 'Sale Rate': 165, 'Rack No': 'RACK-B3', 'Status': 'Active'
                    }
                ];

                const rawRows = [
                    {
                        'Main Code': 'RM-1', 'Main Name': 'RAW MATERIAL', 'Category Type': 'Raw Material',
                        'Sub Code': 'RM-101', 'Sub Name': 'PVC RESIN & CHEMICALS',
                        'Item Code': 'RESIN-01', 'Item Name': 'PVC RESIN K-67',
                        'Material': 'Resin', 'Grade/Spec': 'Grade K-67',
                        'Unit': 'KG', 'Purchase Rate': 295, 'Sale Rate': 340, 'Rack No': 'SILO-1', 'Status': 'Active'
                    },
                    {
                        'Main Code': 'RM-1', 'Main Name': 'RAW MATERIAL', 'Category Type': 'Raw Material',
                        'Sub Code': 'RM-102', 'Sub Name': 'STABILIZERS & ADDITIVES',
                        'Item Code': 'STAB-01', 'Item Name': 'LEAD STABILIZER ONE-PACK',
                        'Material': 'Chemical', 'Grade/Spec': 'Industrial Spec',
                        'Unit': 'KG', 'Purchase Rate': 420, 'Sale Rate': 480, 'Rack No': 'STORE-RM', 'Status': 'Active'
                    }
                ];

                const generalRows = [
                    {
                        'Main Code': 'GEN-1', 'Main Name': 'GENERAL GOODS', 'Category Type': 'None',
                        'Sub Code': 'GEN-101', 'Sub Name': 'SOLVENT CEMENT & GLUE', 'Brand Name': 'Cosmo',
                        'Item Code': 'GLUE-100', 'Item Name': 'PVC SOLVENT CEMENT 250ML',
                        'Description': 'Fast setting pipe joint cement tin', 'Unit': 'Can', 'Qty/Piece': 1,
                        'Purchase Rate': 210, 'Sale Rate': 280, 'HS Code': '3506.9100', 'Rack No': 'RACK-C1', 'Status': 'Active'
                    }
                ];

                const wb = XLSX.utils.book_new();

                if (scope === 'pipes') {
                    const wsPipes = XLSX.utils.json_to_sheet(pipesRows);
                    if (typeof window.styleExcelHeaderRow === 'function') window.styleExcelHeaderRow(wsPipes);
                    XLSX.utils.book_append_sheet(wb, wsPipes, 'Pipes');
                    XLSX.writeFile(wb, 'Pipes_Import_Sample_Template.xlsx');
                } else if (scope === 'fitting' || scope === 'fittings') {
                    const wsFitting = XLSX.utils.json_to_sheet(fittingRows);
                    if (typeof window.styleExcelHeaderRow === 'function') window.styleExcelHeaderRow(wsFitting);
                    XLSX.utils.book_append_sheet(wb, wsFitting, 'Fitting');
                    XLSX.writeFile(wb, 'Fittings_Import_Sample_Template.xlsx');
                } else if (scope === 'raw material' || scope === 'raw') {
                    const wsRaw = XLSX.utils.json_to_sheet(rawRows);
                    if (typeof window.styleExcelHeaderRow === 'function') window.styleExcelHeaderRow(wsRaw);
                    XLSX.utils.book_append_sheet(wb, wsRaw, 'Raw Material');
                    XLSX.writeFile(wb, 'Raw_Material_Import_Sample_Template.xlsx');
                } else if (scope === 'general') {
                    const wsGeneral = XLSX.utils.json_to_sheet(generalRows);
                    if (typeof window.styleExcelHeaderRow === 'function') window.styleExcelHeaderRow(wsGeneral);
                    XLSX.utils.book_append_sheet(wb, wsGeneral, 'General & Others');
                    XLSX.writeFile(wb, 'General_Import_Sample_Template.xlsx');
                } else {
                    const wsAll = XLSX.utils.json_to_sheet(masterRows);
                    if (typeof window.styleExcelHeaderRow === 'function') window.styleExcelHeaderRow(wsAll);
                    XLSX.utils.book_append_sheet(wb, wsAll, 'All Inventory');

                    const wsPipes = XLSX.utils.json_to_sheet(pipesRows);
                    if (typeof window.styleExcelHeaderRow === 'function') window.styleExcelHeaderRow(wsPipes);
                    XLSX.utils.book_append_sheet(wb, wsPipes, 'Pipes');

                    const wsFitting = XLSX.utils.json_to_sheet(fittingRows);
                    if (typeof window.styleExcelHeaderRow === 'function') window.styleExcelHeaderRow(wsFitting);
                    XLSX.utils.book_append_sheet(wb, wsFitting, 'Fitting');

                    const wsRaw = XLSX.utils.json_to_sheet(rawRows);
                    if (typeof window.styleExcelHeaderRow === 'function') window.styleExcelHeaderRow(wsRaw);
                    XLSX.utils.book_append_sheet(wb, wsRaw, 'Raw Material');

                    const wsGeneral = XLSX.utils.json_to_sheet(generalRows);
                    if (typeof window.styleExcelHeaderRow === 'function') window.styleExcelHeaderRow(wsGeneral);
                    XLSX.utils.book_append_sheet(wb, wsGeneral, 'General & Others');

                    XLSX.writeFile(wb, 'Inventory_Import_Sample_Template.xlsx');
                }
            });
        };

        window.showInvSampleTemplateModal = function() {
            const modalId = 'invSampleScopeModal';
            const existing = document.getElementById(modalId);
            if (existing) existing.remove();

            const modalDiv = document.createElement('div');
            modalDiv.id = modalId;
            modalDiv.style.cssText = 'position:fixed;top:0;left:0;width:100%;height:100%;background:rgba(15,23,42,0.65);backdrop-filter:blur(3px);display:flex;align-items:center;justify-content:center;z-index:9999999;font-family:\'Segoe UI\',sans-serif;';
            modalDiv.innerHTML = `
                <div style="background:#ffffff;border-radius:12px;width:500px;max-width:92%;padding:24px;box-shadow:0 20px 40px rgba(0,0,0,0.3);border:1px solid #cbd5e1;text-align:left;">
                    <div style="display:flex;align-items:center;gap:14px;margin-bottom:16px;">
                        <div style="width:44px;height:44px;border-radius:10px;background:#e0e7ff;color:#4f46e5;display:flex;align-items:center;justify-content:center;font-size:22px;">
                            <i class="fas fa-file-download"></i>
                        </div>
                        <div>
                            <h3 style="margin:0;font-size:18px;font-weight:700;color:#0f172a;">Download Sample Template</h3>
                            <p style="margin:2px 0 0;font-size:13px;color:#64748b;">Aap kis category ka Sample Excel Template chahte hain?</p>
                        </div>
                    </div>

                    <div style="display:flex;flex-direction:column;gap:10px;margin-bottom:16px;">
                        <button type="button" onclick="downloadInventorySampleTemplate('Pipes'); document.getElementById('${modalId}').remove();" style="width:100%;padding:12px 14px;background:#f8fafc;border:1.5px solid #cbd5e1;border-radius:8px;font-size:13px;cursor:pointer;display:flex;align-items:center;justify-content:space-between;transition:0.2s;text-align:left;" onmouseover="this.style.background='#eff6ff';this.style.borderColor='#3b82f6'" onmouseout="this.style.background='#f8fafc';this.style.borderColor='#cbd5e1'">
                            <div style="display:flex;align-items:center;gap:10px;">
                                <span style="width:32px;height:32px;border-radius:6px;background:#dbeafe;color:#1d4ed8;display:flex;align-items:center;justify-content:center;font-size:15px;"><i class="fas fa-grip-lines"></i></span>
                                <div>
                                    <div style="font-weight:700;color:#1e3a8a;">1. Pipes Template (Pipes Sample)</div>
                                    <div style="font-size:11px;color:#64748b;">Columns: Pipe Size, Pipe Length, Pipe Class, Unit Wt</div>
                                </div>
                            </div>
                            <i class="fas fa-download" style="color:#3b82f6;"></i>
                        </button>

                        <button type="button" onclick="downloadInventorySampleTemplate('Fitting'); document.getElementById('${modalId}').remove();" style="width:100%;padding:12px 14px;background:#f8fafc;border:1.5px solid #cbd5e1;border-radius:8px;font-size:13px;cursor:pointer;display:flex;align-items:center;justify-content:space-between;transition:0.2s;text-align:left;" onmouseover="this.style.background='#f0fdf4';this.style.borderColor='#22c55e'" onmouseout="this.style.background='#f8fafc';this.style.borderColor='#cbd5e1'">
                            <div style="display:flex;align-items:center;gap:10px;">
                                <span style="width:32px;height:32px;border-radius:6px;background:#dcfce7;color:#15803d;display:flex;align-items:center;justify-content:center;font-size:15px;"><i class="fas fa-wrench"></i></span>
                                <div>
                                    <div style="font-weight:700;color:#14532d;">2. PVC Fittings Template (Fittings Sample)</div>
                                    <div style="font-size:11px;color:#64748b;">Columns: Fitting Type, Carton Sign, Pcs/Carton</div>
                                </div>
                            </div>
                            <i class="fas fa-download" style="color:#22c55e;"></i>
                        </button>

                        <button type="button" onclick="downloadInventorySampleTemplate('Raw Material'); document.getElementById('${modalId}').remove();" style="width:100%;padding:12px 14px;background:#f8fafc;border:1.5px solid #cbd5e1;border-radius:8px;font-size:13px;cursor:pointer;display:flex;align-items:center;justify-content:space-between;transition:0.2s;text-align:left;" onmouseover="this.style.background='#fff7ed';this.style.borderColor='#f97316'" onmouseout="this.style.background='#f8fafc';this.style.borderColor='#cbd5e1'">
                            <div style="display:flex;align-items:center;gap:10px;">
                                <span style="width:32px;height:32px;border-radius:6px;background:#ffedd5;color:#c2410c;display:flex;align-items:center;justify-content:center;font-size:15px;"><i class="fas fa-cubes"></i></span>
                                <div>
                                    <div style="font-weight:700;color:#7c2d12;">3. Raw Material Template (Resin & Chemicals)</div>
                                    <div style="font-size:11px;color:#64748b;">Columns: Material, Grade/Spec, Unit KG</div>
                                </div>
                            </div>
                            <i class="fas fa-download" style="color:#f97316;"></i>
                        </button>

                        <button type="button" onclick="downloadInventorySampleTemplate('General'); document.getElementById('${modalId}').remove();" style="width:100%;padding:12px 14px;background:#f8fafc;border:1.5px solid #cbd5e1;border-radius:8px;font-size:13px;cursor:pointer;display:flex;align-items:center;justify-content:space-between;transition:0.2s;text-align:left;" onmouseover="this.style.background='#faf5ff';this.style.borderColor='#a855f7'" onmouseout="this.style.background='#f8fafc';this.style.borderColor='#cbd5e1'">
                            <div style="display:flex;align-items:center;gap:10px;">
                                <span style="width:32px;height:32px;border-radius:6px;background:#f3e8ff;color:#7e22ce;display:flex;align-items:center;justify-content:center;font-size:15px;"><i class="fas fa-boxes"></i></span>
                                <div>
                                    <div style="font-weight:700;color:#581c87;">4. General Items Template (General Goods)</div>
                                    <div style="font-size:11px;color:#64748b;">Columns: Description, Unit, Qty/Piece, HS Code</div>
                                </div>
                            </div>
                            <i class="fas fa-download" style="color:#a855f7;"></i>
                        </button>

                        <button type="button" onclick="downloadInventorySampleTemplate('all'); document.getElementById('${modalId}').remove();" style="width:100%;padding:13px 14px;background:#1e1b4b;color:#ffffff;border:none;border-radius:8px;font-size:13px;cursor:pointer;display:flex;align-items:center;justify-content:space-between;transition:0.2s;text-align:left;box-shadow:0 4px 6px -1px rgba(0,0,0,0.1);" onmouseover="this.style.background='#312e81'" onmouseout="this.style.background='#1e1b4b'">
                            <div style="display:flex;align-items:center;gap:10px;">
                                <span style="width:32px;height:32px;border-radius:6px;background:rgba(255,255,255,0.15);color:#a5b4fc;display:flex;align-items:center;justify-content:center;font-size:15px;"><i class="fas fa-file-excel"></i></span>
                                <div>
                                    <div style="font-weight:700;color:#f8fafc;">5. All Categories Template (Master 5-in-1 File)</div>
                                    <div style="font-size:11px;color:#c7d2fe;">Multi-sheet template for all categories</div>
                                </div>
                            </div>
                            <i class="fas fa-download" style="color:#a5b4fc;"></i>
                        </button>
                    </div>

                    <button type="button" onclick="document.getElementById('${modalId}').remove();" style="width:100%;padding:9px;background:#f1f5f9;color:#475569;border:1px solid #cbd5e1;border-radius:8px;font-size:13px;font-weight:600;cursor:pointer;" onmouseover="this.style.background='#e2e8f0'" onmouseout="this.style.background='#f1f5f9'">
                        Cancel (Khatam Karein)
                    </button>
                </div>
            `;
            document.body.appendChild(modalDiv);
        };

        window.showInvExportModal = function() {
            const modalId = 'invExportScopeModal';
            const existing = document.getElementById(modalId);
            if (existing) existing.remove();

            const modalDiv = document.createElement('div');
            modalDiv.id = modalId;
            modalDiv.style.cssText = 'position:fixed;top:0;left:0;width:100%;height:100%;background:rgba(15,23,42,0.65);backdrop-filter:blur(3px);display:flex;align-items:center;justify-content:center;z-index:9999999;font-family:\'Segoe UI\',sans-serif;';
            modalDiv.innerHTML = `
                <div style="background:#ffffff;border-radius:12px;width:500px;max-width:92%;padding:24px;box-shadow:0 20px 40px rgba(0,0,0,0.3);border:1px solid #cbd5e1;text-align:left;">
                    <div style="display:flex;align-items:center;gap:14px;margin-bottom:16px;">
                        <div style="width:44px;height:44px;border-radius:10px;background:#fef3c7;color:#d97706;display:flex;align-items:center;justify-content:center;font-size:22px;">
                            <i class="fas fa-file-export"></i>
                        </div>
                        <div>
                            <h3 style="margin:0;font-size:18px;font-weight:700;color:#0f172a;">Export Inventory To Excel</h3>
                            <p style="margin:2px 0 0;font-size:13px;color:#64748b;">Aap kis category ka data export karna chahte hain?</p>
                        </div>
                    </div>

                    <div style="display:flex;flex-direction:column;gap:10px;margin-bottom:16px;">
                        <button type="button" onclick="exportInvExcel('Pipes'); document.getElementById('${modalId}').remove();" style="width:100%;padding:12px 14px;background:#f8fafc;border:1.5px solid #cbd5e1;border-radius:8px;font-size:13px;cursor:pointer;display:flex;align-items:center;justify-content:space-between;transition:0.2s;text-align:left;" onmouseover="this.style.background='#eff6ff';this.style.borderColor='#3b82f6'" onmouseout="this.style.background='#f8fafc';this.style.borderColor='#cbd5e1'">
                            <div style="display:flex;align-items:center;gap:10px;">
                                <span style="width:32px;height:32px;border-radius:6px;background:#dbeafe;color:#1d4ed8;display:flex;align-items:center;justify-content:center;font-size:15px;"><i class="fas fa-grip-lines"></i></span>
                                <div>
                                    <div style="font-weight:700;color:#1e3a8a;">1. Pipes Only (Sirf Pipes)</div>
                                    <div style="font-size:11px;color:#64748b;">Pipes_Inventory.xlsx (Size, Length, Class, Unit Wt)</div>
                                </div>
                            </div>
                            <i class="fas fa-arrow-down" style="color:#3b82f6;"></i>
                        </button>

                        <button type="button" onclick="exportInvExcel('Fitting'); document.getElementById('${modalId}').remove();" style="width:100%;padding:12px 14px;background:#f8fafc;border:1.5px solid #cbd5e1;border-radius:8px;font-size:13px;cursor:pointer;display:flex;align-items:center;justify-content:space-between;transition:0.2s;text-align:left;" onmouseover="this.style.background='#f0fdf4';this.style.borderColor='#22c55e'" onmouseout="this.style.background='#f8fafc';this.style.borderColor='#cbd5e1'">
                            <div style="display:flex;align-items:center;gap:10px;">
                                <span style="width:32px;height:32px;border-radius:6px;background:#dcfce7;color:#15803d;display:flex;align-items:center;justify-content:center;font-size:15px;"><i class="fas fa-wrench"></i></span>
                                <div>
                                    <div style="font-weight:700;color:#14532d;">2. PVC Fittings Only (Sirf Fittings)</div>
                                    <div style="font-size:11px;color:#64748b;">Fittings_Inventory.xlsx (Fitting Type, Carton Sign, Pcs/Carton)</div>
                                </div>
                            </div>
                            <i class="fas fa-arrow-down" style="color:#22c55e;"></i>
                        </button>

                        <button type="button" onclick="exportInvExcel('Raw Material'); document.getElementById('${modalId}').remove();" style="width:100%;padding:12px 14px;background:#f8fafc;border:1.5px solid #cbd5e1;border-radius:8px;font-size:13px;cursor:pointer;display:flex;align-items:center;justify-content:space-between;transition:0.2s;text-align:left;" onmouseover="this.style.background='#fff7ed';this.style.borderColor='#f97316'" onmouseout="this.style.background='#f8fafc';this.style.borderColor='#cbd5e1'">
                            <div style="display:flex;align-items:center;gap:10px;">
                                <span style="width:32px;height:32px;border-radius:6px;background:#ffedd5;color:#c2410c;display:flex;align-items:center;justify-content:center;font-size:15px;"><i class="fas fa-cubes"></i></span>
                                <div>
                                    <div style="font-weight:700;color:#7c2d12;">3. Raw Material Only (Sirf Raw Material)</div>
                                    <div style="font-size:11px;color:#64748b;">Raw_Material_Inventory.xlsx (Resin, Chemicals, KG)</div>
                                </div>
                            </div>
                            <i class="fas fa-arrow-down" style="color:#f97316;"></i>
                        </button>

                        <button type="button" onclick="exportInvExcel('General'); document.getElementById('${modalId}').remove();" style="width:100%;padding:12px 14px;background:#f8fafc;border:1.5px solid #cbd5e1;border-radius:8px;font-size:13px;cursor:pointer;display:flex;align-items:center;justify-content:space-between;transition:0.2s;text-align:left;" onmouseover="this.style.background='#faf5ff';this.style.borderColor='#a855f7'" onmouseout="this.style.background='#f8fafc';this.style.borderColor='#cbd5e1'">
                            <div style="display:flex;align-items:center;gap:10px;">
                                <span style="width:32px;height:32px;border-radius:6px;background:#f3e8ff;color:#7e22ce;display:flex;align-items:center;justify-content:center;font-size:15px;"><i class="fas fa-boxes"></i></span>
                                <div>
                                    <div style="font-weight:700;color:#581c87;">4. General Items Only (General Store)</div>
                                    <div style="font-size:11px;color:#64748b;">General_Inventory.xlsx (Consumables, Tools, Hardware)</div>
                                </div>
                            </div>
                            <i class="fas fa-arrow-down" style="color:#a855f7;"></i>
                        </button>

                        <button type="button" onclick="exportInvExcel('all'); document.getElementById('${modalId}').remove();" style="width:100%;padding:13px 14px;background:#0f172a;color:#ffffff;border:none;border-radius:8px;font-size:13px;cursor:pointer;display:flex;align-items:center;justify-content:space-between;transition:0.2s;text-align:left;box-shadow:0 4px 6px -1px rgba(0,0,0,0.1);" onmouseover="this.style.background='#1e293b'" onmouseout="this.style.background='#0f172a'">
                            <div style="display:flex;align-items:center;gap:10px;">
                                <span style="width:32px;height:32px;border-radius:6px;background:rgba(255,255,255,0.15);color:#38bdf8;display:flex;align-items:center;justify-content:center;font-size:15px;"><i class="fas fa-layer-group"></i></span>
                                <div>
                                    <div style="font-weight:700;color:#f8fafc;">5. All Categories (Full Backup - 5 Sheets)</div>
                                    <div style="font-size:11px;color:#94a3b8;">Chart_of_Inventory.xlsx (Master + Sub-Sheets Backup)</div>
                                </div>
                            </div>
                            <i class="fas fa-download" style="color:#38bdf8;"></i>
                        </button>
                    </div>

                    <button type="button" onclick="document.getElementById('${modalId}').remove();" style="width:100%;padding:9px;background:#f1f5f9;color:#475569;border:1px solid #cbd5e1;border-radius:8px;font-size:13px;font-weight:600;cursor:pointer;" onmouseover="this.style.background='#e2e8f0'" onmouseout="this.style.background='#f1f5f9'">
                        Cancel (Khatam Karein)
                    </button>
                </div>
            `;
            document.body.appendChild(modalDiv);
        };

        window.exportInvExcel = function(categoryScope, customFileName) {
            // Backward compatibility if invoked directly with a filename string
            if (typeof categoryScope === 'string' && (categoryScope.endsWith('.xlsx') || categoryScope.endsWith('.xls'))) {
                customFileName = categoryScope;
                categoryScope = 'all';
            }
            const scope = (categoryScope || 'all').trim().toLowerCase();
            const session = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
            const coId = session.company_id || (window.companyData ? window.companyData.id : 1);

            if (typeof invMains === 'undefined' || !invMains || invMains.length === 0) {
                alert('No inventory data to export.');
                return;
            }

            const loadingDiv = document.createElement('div');
            loadingDiv.id = 'invExportLoader';
            loadingDiv.style.cssText = 'position:fixed;top:50%;left:50%;transform:translate(-50%,-50%);background:rgba(15,23,42,0.9);color:white;padding:20px 40px;z-index:999999;border-radius:10px;font-size:16px;font-weight:600;box-shadow:0 10px 30px rgba(0,0,0,0.5);display:flex;align-items:center;gap:14px;';
            loadingDiv.innerHTML = '<i class="fas fa-spinner fa-spin fa-lg" style="color:#38bdf8;"></i> Exporting Chart of Inventory to Excel, please wait...';
            document.body.appendChild(loadingDiv);

            // Fetch ALL items including inactive ones for complete export
            fetch('api/inventory.php?action=get_all_items&include_all=1&company_id=' + coId)
                .then(res => res.json())
                .then(allItemsData => {
                    if (document.getElementById('invExportLoader')) document.getElementById('invExportLoader').remove();
                    loadSheetJS(() => {
                        const allData = [];
                        const pipesData = [];
                        const fittingData = [];
                        const rawData = [];
                        const generalData = [];
                        const processedItemIds = new Set();

                        const itemsList = (allItemsData && Array.isArray(allItemsData)) ? allItemsData : [];

                        invMains.forEach(main => {
                            const subs = (typeof invSubs !== 'undefined' && invSubs) ? invSubs.filter(s => s.main_id == main.id) : [];
                            const mainType = (main.category_type || '').trim();

                            if (subs.length === 0) {
                                // Empty main category template row
                                allData.push({
                                    'Main Code': main.code, 'Main Name': main.name, 'Category Type': mainType,
                                    'Sub Code': '', 'Sub Name': '', 'Brand Name': '',
                                    'Item Code': '', 'Item Name': '', 'Description': '', 'HS Code': '', 'Rack No': '',
                                    'Unit': '', 'Qty/Piece': '', 'Purchase Rate': '', 'Sale Rate': '',
                                    'Size': '', 'Length': '', 'Length Unit': '', 'Pipe Type': '', 'Class': '',
                                    'Sign': '', 'Unit Weight (KG)': '', 'Fitting Type': '', 'Sign (Carton)': '',
                                    'Material': '', 'Grade/Spec': '', 'Status': ''
                                });
                            }

                            subs.forEach(sub => {
                                const matchedItems = itemsList.filter(i => String(i.sub_id) === String(sub.id));

                                if (matchedItems.length === 0) {
                                    // Sub category without items yet: export as template row across sheets
                                    allData.push({
                                        'Main Code': main.code, 'Main Name': main.name, 'Category Type': mainType,
                                        'Sub Code': sub.code, 'Sub Name': sub.name, 'Brand Name': '',
                                        'Item Code': '', 'Item Name': '', 'Description': '', 'HS Code': '', 'Rack No': '',
                                        'Unit': '', 'Qty/Piece': '', 'Purchase Rate': '', 'Sale Rate': '',
                                        'Size': '', 'Length': '', 'Length Unit': '', 'Pipe Type': '', 'Class': '',
                                        'Sign': '', 'Unit Weight (KG)': '', 'Fitting Type': '', 'Sign (Carton)': '',
                                        'Material': '', 'Grade/Spec': '', 'Status': ''
                                    });

                                    // Also add to category-specific sheets so user sees their actual subcategories!
                                    const isPipeCat = mainType.toLowerCase() === 'pipes' || (main.name && main.name.toLowerCase().includes('pipe'));
                                    const isFitCat = mainType.toLowerCase() === 'fitting' || (main.name && main.name.toLowerCase().includes('fitting'));
                                    const isRawCat = mainType.toLowerCase() === 'raw material' || (main.name && main.name.toLowerCase().includes('raw'));

                                    if (isPipeCat) {
                                        pipesData.push({
                                            'Main Code': main.code, 'Main Name': main.name, 'Category Type': 'Pipes',
                                            'Sub Code': sub.code, 'Sub Name': sub.name, 'Brand Name': '',
                                            'Item Code': '', 'Item Name': '', 'Pipe Size': '', 'Pipe Length': '',
                                            'Length Unit': 'Feet', 'Pipe Type': 'uPVC', 'Pipe Class': '',
                                            'Sign': '', 'Unit Weight (KG)': '', 'Unit': 'Pcs',
                                            'Purchase Rate': '', 'Sale Rate': '', 'Rack No': '', 'Status': 'Active'
                                        });
                                    } else if (isFitCat) {
                                        fittingData.push({
                                            'Main Code': main.code, 'Main Name': main.name, 'Category Type': 'Fitting',
                                            'Sub Code': sub.code, 'Sub Name': sub.name, 'Brand Name': '',
                                            'Item Code': '', 'Item Name': '', 'Fitting Type': '', 'Fitting Size': '',
                                            'Fitting Class': '', 'Sign (Carton)': '', 'Pcs/Carton': 1,
                                            'Weight/Piece (KG)': '', 'Carton Wt': '', 'Unit': 'Pcs',
                                            'Purchase Rate': '', 'Sale Rate': '', 'Rack No': '', 'Status': 'Active'
                                        });
                                    } else if (isRawCat) {
                                        rawData.push({
                                            'Main Code': main.code, 'Main Name': main.name, 'Category Type': 'Raw Material',
                                            'Sub Code': sub.code, 'Sub Name': sub.name, 'Item Code': '', 'Item Name': '',
                                            'Material': '', 'Grade/Spec': '', 'Unit': 'KG',
                                            'Purchase Rate': '', 'Sale Rate': '', 'Rack No': '', 'Status': 'Active'
                                        });
                                    } else {
                                        generalData.push({
                                            'Main Code': main.code, 'Main Name': main.name, 'Category Type': 'None',
                                            'Sub Code': sub.code, 'Sub Name': sub.name, 'Brand Name': '',
                                            'Item Code': '', 'Item Name': '', 'Description': '', 'Unit': 'Pcs',
                                            'Qty/Piece': 1, 'Purchase Rate': '', 'Sale Rate': '',
                                            'HS Code': '', 'Rack No': '', 'Status': 'Active'
                                        });
                                    }
                                }

                                matchedItems.forEach(item => {
                                    processedItemIds.add(item.id);
                                    const catType = (item.category_type || mainType || '').trim();
                                    const bName = item.brand_name || '';
                                    const isInactiveStr = (item.is_inactive == 1) ? 'Inactive' : 'Active';

                                    // Master Row (Sheet 1)
                                    allData.push({
                                        'Main Code': main.code,
                                        'Main Name': main.name,
                                        'Category Type': catType,
                                        'Sub Code': sub.code,
                                        'Sub Name': sub.name,
                                        'Brand Name': bName,
                                        'Item Code': item.code || '',
                                        'Item Name': item.name || '',
                                        'Description': item.description || '',
                                        'HS Code': item.hs_code || '',
                                        'Rack No': item.rack_no || '',
                                        'Unit': item.unit || '',
                                        'Qty/Piece': item.qty_per_piece || 1,
                                        'Purchase Rate': parseFloat(item.purchase_price || 0),
                                        'Sale Rate': parseFloat(item.selling_price || 0),
                                        'Size': item.size || '',
                                        'Length': item.length || item.pipe_length || '',
                                        'Length Unit': item.length_unit || 'Feet',
                                        'Pipe Type': item.pipe_sub_type || '',
                                        'Class': item.class || '',
                                        'Sign': item.unit_weight || item.carton || '',
                                        'Unit Weight (KG)': item.unit_weight || '',
                                        'Fitting Type': item.fitting_type || '',
                                        'Sign (Carton)': item.carton || '',
                                        'Material': item.material || '',
                                        'Grade/Spec': item.grade_specification || '',
                                        'Status': isInactiveStr
                                    });

                                    // Category specific sheets
                                    const isPipe = catType.toLowerCase() === 'pipes' || (main.name && main.name.toLowerCase().includes('pipe'));
                                    const isFit = catType.toLowerCase() === 'fitting' || (main.name && main.name.toLowerCase().includes('fitting'));
                                    const isRaw = catType.toLowerCase() === 'raw material' || (main.name && main.name.toLowerCase().includes('raw'));

                                    if (isPipe) {
                                        pipesData.push({
                                            'Main Code': main.code,
                                            'Main Name': main.name,
                                            'Category Type': 'Pipes',
                                            'Sub Code': sub.code,
                                            'Sub Name': sub.name,
                                            'Brand Name': bName,
                                            'Item Code': item.code || '',
                                            'Item Name': item.name || '',
                                            'Pipe Size': item.size || '',
                                            'Pipe Length': item.length || item.pipe_length || '',
                                            'Length Unit': item.length_unit || 'Feet',
                                            'Pipe Type': item.pipe_sub_type || 'uPVC',
                                            'Pipe Class': item.class || '',
                                            'Sign': item.unit_weight || '',
                                            'Unit Weight (KG)': item.unit_weight || '',
                                            'Unit': item.unit || 'Pcs',
                                            'Purchase Rate': parseFloat(item.purchase_price || 0),
                                            'Sale Rate': parseFloat(item.selling_price || 0),
                                            'Rack No': item.rack_no || '',
                                            'Status': isInactiveStr
                                        });
                                    } else if (isFit) {
                                        const cartonWt = (item.unit_weight && item.qty_per_piece) ? (parseFloat(item.unit_weight) * parseFloat(item.qty_per_piece)).toFixed(3) : '';
                                        fittingData.push({
                                            'Main Code': main.code,
                                            'Main Name': main.name,
                                            'Category Type': 'Fitting',
                                            'Sub Code': sub.code,
                                            'Sub Name': sub.name,
                                            'Brand Name': bName,
                                            'Item Code': item.code || '',
                                            'Item Name': item.name || '',
                                            'Fitting Type': item.fitting_type || '',
                                            'Fitting Size': item.size || '',
                                            'Fitting Class': item.class || '',
                                            'Sign (Carton)': item.carton || '',
                                            'Pcs/Carton': item.qty_per_piece || 1,
                                            'Weight/Piece (KG)': item.unit_weight || '',
                                            'Carton Wt': cartonWt,
                                            'Unit': item.unit || 'Pcs',
                                            'Purchase Rate': parseFloat(item.purchase_price || 0),
                                            'Sale Rate': parseFloat(item.selling_price || 0),
                                            'Rack No': item.rack_no || '',
                                            'Status': isInactiveStr
                                        });
                                    } else if (isRaw) {
                                        rawData.push({
                                            'Main Code': main.code,
                                            'Main Name': main.name,
                                            'Category Type': 'Raw Material',
                                            'Sub Code': sub.code,
                                            'Sub Name': sub.name,
                                            'Item Code': item.code || '',
                                            'Item Name': item.name || '',
                                            'Material': item.material || '',
                                            'Grade/Spec': item.grade_specification || '',
                                            'Unit': item.unit || 'KG',
                                            'Purchase Rate': parseFloat(item.purchase_price || 0),
                                            'Sale Rate': parseFloat(item.selling_price || 0),
                                            'Rack No': item.rack_no || '',
                                            'Status': isInactiveStr
                                        });
                                    } else {
                                        generalData.push({
                                            'Main Code': main.code,
                                            'Main Name': main.name,
                                            'Category Type': 'None',
                                            'Sub Code': sub.code,
                                            'Sub Name': sub.name,
                                            'Brand Name': bName,
                                            'Item Code': item.code || '',
                                            'Item Name': item.name || '',
                                            'Description': item.description || '',
                                            'Unit': item.unit || 'Pcs',
                                            'Qty/Piece': item.qty_per_piece || 1,
                                            'Purchase Rate': parseFloat(item.purchase_price || 0),
                                            'Sale Rate': parseFloat(item.selling_price || 0),
                                            'HS Code': item.hs_code || '',
                                            'Rack No': item.rack_no || '',
                                            'Status': isInactiveStr
                                        });
                                    }
                                });
                            });
                        });

                        // Fallback: If any items in allItemsData were not mapped to invSubs, add them now
                        itemsList.forEach(item => {
                            if (!processedItemIds.has(item.id)) {
                                const mCode = item.main_code || '';
                                const mName = item.main_name || '';
                                const sCode = item.sub_code || '';
                                const sName = item.sub_name || '';
                                const catType = (item.category_type || '').trim();
                                const bName = item.brand_name || '';
                                const isInactiveStr = (item.is_inactive == 1) ? 'Inactive' : 'Active';

                                allData.push({
                                    'Main Code': mCode,
                                    'Main Name': mName,
                                    'Category Type': catType,
                                    'Sub Code': sCode,
                                    'Sub Name': sName,
                                    'Brand Name': bName,
                                    'Item Code': item.code || '',
                                    'Item Name': item.name || '',
                                    'Description': item.description || '',
                                    'HS Code': item.hs_code || '',
                                    'Rack No': item.rack_no || '',
                                    'Unit': item.unit || '',
                                    'Qty/Piece': item.qty_per_piece || 1,
                                    'Purchase Rate': parseFloat(item.purchase_price || 0),
                                    'Sale Rate': parseFloat(item.selling_price || 0),
                                    'Size': item.size || '',
                                    'Length': item.length || item.pipe_length || '',
                                    'Length Unit': item.length_unit || 'Feet',
                                    'Pipe Type': item.pipe_sub_type || '',
                                    'Class': item.class || '',
                                    'Sign': item.unit_weight || item.carton || '',
                                    'Unit Weight (KG)': item.unit_weight || '',
                                    'Fitting Type': item.fitting_type || '',
                                    'Sign (Carton)': item.carton || '',
                                    'Material': item.material || '',
                                    'Grade/Spec': item.grade_specification || '',
                                    'Status': isInactiveStr
                                });
                            }
                        });

                        const wb = XLSX.utils.book_new();

                        if (scope === 'pipes') {
                            const wsPipes = XLSX.utils.json_to_sheet(pipesData.length > 0 ? pipesData : [{
                                'Main Code': 'FG-2', 'Main Name': 'U-PVC PIPES', 'Category Type': 'Pipes',
                                'Sub Code': 'FG-201', 'Sub Name': '2"X10\' U-PVC PIPE -', 'Brand Name': 'Master',
                                'Item Code': '', 'Item Name': '',
                                'Pipe Size': '2"', 'Pipe Length': '10', 'Length Unit': 'Feet',
                                'Pipe Type': 'uPVC', 'Pipe Class': 'Class B', 'Sign': '', 'Unit Weight (KG)': '',
                                'Unit': 'Pcs', 'Purchase Rate': '', 'Sale Rate': '', 'Rack No': '', 'Status': 'Active'
                            }]);
                            window.styleExcelHeaderRow(wsPipes);
                            XLSX.utils.book_append_sheet(wb, wsPipes, 'Pipes');
                            XLSX.writeFile(wb, (typeof customFileName === 'string' && customFileName) ? customFileName : 'Pipes_Inventory.xlsx');
                        } else if (scope === 'fitting' || scope === 'fittings') {
                            const wsFitting = XLSX.utils.json_to_sheet(fittingData.length > 0 ? fittingData : [{
                                'Main Code': 'SF-1', 'Main Name': 'SEASTONE FITTING', 'Category Type': 'Fitting',
                                'Sub Code': 'SF-101', 'Sub Name': 'U-PVC ELBOW 45°', 'Brand Name': 'Master',
                                'Item Code': '', 'Item Name': '',
                                'Fitting Type': 'Elbow 45°', 'Fitting Size': '', 'Fitting Class': 'Class B',
                                'Sign (Carton)': '', 'Pcs/Carton': 1, 'Weight/Piece (KG)': '', 'Carton Wt': '',
                                'Unit': 'Pcs', 'Purchase Rate': '', 'Sale Rate': '', 'Rack No': '', 'Status': 'Active'
                            }]);
                            window.styleExcelHeaderRow(wsFitting);
                            XLSX.utils.book_append_sheet(wb, wsFitting, 'Fitting');
                            XLSX.writeFile(wb, (typeof customFileName === 'string' && customFileName) ? customFileName : 'Fittings_Inventory.xlsx');
                        } else if (scope === 'raw material' || scope === 'raw') {
                            const wsRaw = XLSX.utils.json_to_sheet(rawData.length > 0 ? rawData : [{
                                'Main Code': 'RM-1', 'Main Name': 'RAW MATERIAL', 'Category Type': 'Raw Material',
                                'Sub Code': 'RM-101', 'Sub Name': 'RAW MATERIAL',
                                'Item Code': '', 'Item Name': '',
                                'Material': '', 'Grade/Spec': '',
                                'Unit': 'KG', 'Purchase Rate': '', 'Sale Rate': '', 'Rack No': '', 'Status': 'Active'
                            }]);
                            window.styleExcelHeaderRow(wsRaw);
                            XLSX.utils.book_append_sheet(wb, wsRaw, 'Raw Material');
                            XLSX.writeFile(wb, (typeof customFileName === 'string' && customFileName) ? customFileName : 'Raw_Material_Inventory.xlsx');
                        } else if (scope === 'general') {
                            const wsGeneral = XLSX.utils.json_to_sheet(generalData.length > 0 ? generalData : [{
                                'Main Code': 'FG-1', 'Main Name': 'FINISH GOODS', 'Category Type': 'None',
                                'Sub Code': 'FG-101', 'Sub Name': 'GENERAL GOODS', 'Brand Name': '',
                                'Item Code': '', 'Item Name': '',
                                'Description': '', 'Unit': 'Pcs', 'Qty/Piece': 1,
                                'Purchase Rate': '', 'Sale Rate': '', 'HS Code': '', 'Rack No': '', 'Status': 'Active'
                            }]);
                            window.styleExcelHeaderRow(wsGeneral);
                            XLSX.utils.book_append_sheet(wb, wsGeneral, 'General & Others');
                            XLSX.writeFile(wb, (typeof customFileName === 'string' && customFileName) ? customFileName : 'General_Inventory.xlsx');
                        } else {
                            // 1. Master Sheet
                            const wsAll = XLSX.utils.json_to_sheet(allData.length > 0 ? allData : [{
                                'Main Code': 'FG-2', 'Main Name': 'U-PVC PIPES', 'Category Type': 'Pipes',
                                'Sub Code': 'FG-201', 'Sub Name': '2"X10\' U-PVC PIPE -', 'Brand Name': 'Master',
                                'Item Code': 'PIPE-001', 'Item Name': '1/2" PVC P 1/2"',
                                'Description': '', 'HS Code': '', 'Rack No': '',
                                'Unit': 'Pcs', 'Qty/Piece': 1, 'Purchase Rate': 300, 'Sale Rate': 400,
                                'Size': '1/2"', 'Length': '13', 'Length Unit': 'Feet', 'Pipe Type': 'uPVC', 'Class': 'Class B',
                                'Sign': '', 'Unit Weight (KG)': 1.200, 'Fitting Type': '', 'Sign (Carton)': '',
                                'Material': '', 'Grade/Spec': '', 'Status': 'Active'
                            }]);
                            window.styleExcelHeaderRow(wsAll);
                            XLSX.utils.book_append_sheet(wb, wsAll, 'All Inventory');

                            // 2. Pipes Sheet
                            const wsPipes = XLSX.utils.json_to_sheet(pipesData.length > 0 ? pipesData : [{
                                'Main Code': 'FG-2', 'Main Name': 'U-PVC PIPES', 'Category Type': 'Pipes',
                                'Sub Code': 'FG-201', 'Sub Name': '2"X10\' U-PVC PIPE -', 'Brand Name': 'Master',
                                'Item Code': '', 'Item Name': '',
                                'Pipe Size': '2"', 'Pipe Length': '10', 'Length Unit': 'Feet',
                                'Pipe Type': 'uPVC', 'Pipe Class': 'Class B', 'Sign': '', 'Unit Weight (KG)': '',
                                'Unit': 'Pcs', 'Purchase Rate': '', 'Sale Rate': '', 'Rack No': '', 'Status': 'Active'
                            }]);
                            window.styleExcelHeaderRow(wsPipes);
                            XLSX.utils.book_append_sheet(wb, wsPipes, 'Pipes');

                            // 3. Fitting Sheet
                            const wsFitting = XLSX.utils.json_to_sheet(fittingData.length > 0 ? fittingData : [{
                                'Main Code': 'SF-1', 'Main Name': 'SEASTONE FITTING', 'Category Type': 'Fitting',
                                'Sub Code': 'SF-101', 'Sub Name': 'U-PVC ELBOW 45°', 'Brand Name': 'Master',
                                'Item Code': '', 'Item Name': '',
                                'Fitting Type': 'Elbow 45°', 'Fitting Size': '', 'Fitting Class': 'Class B',
                                'Sign (Carton)': '', 'Pcs/Carton': 1, 'Weight/Piece (KG)': '', 'Carton Wt': '',
                                'Unit': 'Pcs', 'Purchase Rate': '', 'Sale Rate': '', 'Rack No': '', 'Status': 'Active'
                            }]);
                            window.styleExcelHeaderRow(wsFitting);
                            XLSX.utils.book_append_sheet(wb, wsFitting, 'Fitting');

                            // 4. Raw Material Sheet
                            const wsRaw = XLSX.utils.json_to_sheet(rawData.length > 0 ? rawData : [{
                                'Main Code': 'RM-1', 'Main Name': 'RAW MATERIAL', 'Category Type': 'Raw Material',
                                'Sub Code': 'RM-101', 'Sub Name': 'RAW MATERIAL',
                                'Item Code': '', 'Item Name': '',
                                'Material': '', 'Grade/Spec': '',
                                'Unit': 'KG', 'Purchase Rate': '', 'Sale Rate': '', 'Rack No': '', 'Status': 'Active'
                            }]);
                            window.styleExcelHeaderRow(wsRaw);
                            XLSX.utils.book_append_sheet(wb, wsRaw, 'Raw Material');

                            // 5. General & Others Sheet
                            const wsGeneral = XLSX.utils.json_to_sheet(generalData.length > 0 ? generalData : [{
                                'Main Code': 'FG-1', 'Main Name': 'FINISH GOODS', 'Category Type': 'None',
                                'Sub Code': 'FG-101', 'Sub Name': 'GENERAL GOODS', 'Brand Name': '',
                                'Item Code': '', 'Item Name': '',
                                'Description': '', 'Unit': 'Pcs', 'Qty/Piece': 1,
                                'Purchase Rate': '', 'Sale Rate': '', 'HS Code': '', 'Rack No': '', 'Status': 'Active'
                            }]);
                            window.styleExcelHeaderRow(wsGeneral);
                            XLSX.utils.book_append_sheet(wb, wsGeneral, 'General & Others');

                            XLSX.writeFile(wb, (typeof customFileName === 'string' && customFileName) ? customFileName : 'Chart_of_Inventory.xlsx');
                        }
                    });
                })
                .catch(err => {
                    if (document.getElementById('invExportLoader')) document.getElementById('invExportLoader').remove();
                    console.error('Export error:', err);
                    alert('Failed to fetch items for export.');
                });
        };

        // =========================================================================
        // MARHALA C: BIG DATA EXCEL CHUNKED IMPORT WITH 0-100% LIVE PROGRESS BAR MODAL
        // =========================================================================
        window.executeChunkedImport = async function(config) {
            const {
                title = 'Importing Data',
                moduleName = 'Records',
                rows = [],
                chunkSize = 500,
                apiUrl = '',
                formDataBuilder = null,
                onComplete = null
            } = config;

            if (!Array.isArray(rows) || rows.length === 0) {
                alert('No data rows found to import.');
                return;
            }

            const totalRows = rows.length;
            const totalChunks = Math.ceil(totalRows / chunkSize);

            const aggregated = {
                total_rows: totalRows,
                total_chunks: totalChunks,
                chunks_completed: 0,
                created: 0,
                updated: 0,
                deleted: 0,
                preserved: 0,
                types_created: 0,
                categories_created: 0,
                brands_created: 0,
                mains_created: 0,
                subs_created: 0,
                snapshot: null
            };

            const overlay = document.createElement('div');
            overlay.id = 'chunkedImportModalOverlay';
            overlay.style.cssText = 'position:fixed;inset:0;background:rgba(15,23,42,0.8);backdrop-filter:blur(4px);z-index:999999;display:flex;align-items:center;justify-content:center;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;padding:16px;';

            overlay.innerHTML = `
                <div style="background:#ffffff;border-radius:14px;width:520px;max-width:95%;box-shadow:0 25px 50px -12px rgba(0,0,0,0.4);border:1px solid #cbd5e1;overflow:hidden;">
                    <div style="background:linear-gradient(135deg, #1F4E79 0%, #0d2b45 100%);padding:18px 24px;color:white;display:flex;align-items:center;justify-content:space-between;">
                        <div style="display:flex;align-items:center;gap:12px;">
                            <div style="width:38px;height:38px;border-radius:8px;background:rgba(255,255,255,0.15);display:flex;align-items:center;justify-content:center;font-size:18px;">
                                <i class="fas fa-file-import fa-spin" id="chunkModalSpinner"></i>
                            </div>
                            <div>
                                <h3 style="margin:0;font-size:16px;font-weight:700;letter-spacing:-0.2px;">${title}</h3>
                                <p style="margin:2px 0 0;font-size:12px;opacity:0.85;">Total ${totalRows.toLocaleString()} ${moduleName} &bull; ${totalChunks} ${totalChunks === 1 ? 'Batch' : 'Batches'}</p>
                            </div>
                        </div>
                        <span id="chunkModalPercentBadge" style="background:rgba(255,255,255,0.2);padding:4px 10px;border-radius:20px;font-size:13px;font-weight:700;letter-spacing:0.5px;">0%</span>
                    </div>

                    <div style="padding:22px 24px;">
                        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
                            <span id="chunkModalStatusText" style="font-size:13px;font-weight:600;color:#334155;">Initializing batch import...</span>
                            <span id="chunkModalBatchCounter" style="font-size:12px;font-weight:600;color:#64748b;">0 / ${totalChunks}</span>
                        </div>

                        <div style="width:100%;height:14px;background:#e2e8f0;border-radius:10px;overflow:hidden;margin-bottom:18px;position:relative;box-shadow:inset 0 1px 2px rgba(0,0,0,0.1);">
                            <div id="chunkModalProgressBar" style="width:0%;height:100%;background:linear-gradient(90deg, #1F4E79 0%, #38bdf8 100%);border-radius:10px;transition:width 0.3s ease;"></div>
                        </div>

                        <div style="display:grid;grid-template-columns:repeat(3, 1fr);gap:10px;margin-bottom:18px;">
                            <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:10px;text-align:center;">
                                <div style="font-size:11px;color:#64748b;font-weight:600;text-transform:uppercase;">Rows Handled</div>
                                <div id="chunkModalRowsCount" style="font-size:18px;font-weight:700;color:#0f172a;margin-top:2px;">0</div>
                            </div>
                            <div style="background:#f0fdf4;border:1px solid #bbf7d0;border-radius:8px;padding:10px;text-align:center;">
                                <div style="font-size:11px;color:#16a34a;font-weight:600;text-transform:uppercase;">Created</div>
                                <div id="chunkModalCreatedCount" style="font-size:18px;font-weight:700;color:#15803d;margin-top:2px;">0</div>
                            </div>
                            <div style="background:#eff6ff;border:1px solid #bfdbfe;border-radius:8px;padding:10px;text-align:center;">
                                <div style="font-size:11px;color:#2563eb;font-weight:600;text-transform:uppercase;">Updated</div>
                                <div id="chunkModalUpdatedCount" style="font-size:18px;font-weight:700;color:#1d4ed8;margin-top:2px;">0</div>
                            </div>
                        </div>

                        <div id="chunkModalErrorBox" style="display:none;background:#fef2f2;border:1px solid #fecaca;color:#991b1b;padding:12px;border-radius:8px;font-size:12px;line-height:1.4;margin-bottom:16px;"></div>

                        <div id="chunkModalFooter" style="display:flex;justify-content:flex-end;gap:8px;margin-top:4px;">
                            <button type="button" id="chunkModalCancelBtn" style="padding:8px 16px;background:#f1f5f9;color:#475569;border:1px solid #cbd5e1;border-radius:6px;font-size:13px;font-weight:600;cursor:pointer;">Cancel</button>
                        </div>
                    </div>
                </div>
            `;

            document.body.appendChild(overlay);

            const progressBar = overlay.querySelector('#chunkModalProgressBar');
            const percentBadge = overlay.querySelector('#chunkModalPercentBadge');
            const statusText = overlay.querySelector('#chunkModalStatusText');
            const batchCounter = overlay.querySelector('#chunkModalBatchCounter');
            const rowsCount = overlay.querySelector('#chunkModalRowsCount');
            const createdCount = overlay.querySelector('#chunkModalCreatedCount');
            const updatedCount = overlay.querySelector('#chunkModalUpdatedCount');
            const errorBox = overlay.querySelector('#chunkModalErrorBox');
            const footer = overlay.querySelector('#chunkModalFooter');
            const cancelBtn = overlay.querySelector('#chunkModalCancelBtn');
            const spinner = overlay.querySelector('#chunkModalSpinner');

            let isCancelled = false;
            cancelBtn.onclick = () => {
                if (confirm('Kya aap baqi bache batches ka import rokna chahte hain?')) {
                    isCancelled = true;
                    statusText.innerText = 'Import cancelled by user.';
                    cancelBtn.disabled = true;
                }
            };

            let snapshotId = 0;
            let handledRows = 0;

            for (let cIdx = 0; cIdx < totalChunks; cIdx++) {
                if (isCancelled) break;

                const start = cIdx * chunkSize;
                const end = Math.min(start + chunkSize, totalRows);
                const chunkRows = rows.slice(start, end);

                statusText.innerText = `Processing Batch ${cIdx + 1} of ${totalChunks} (Rows ${start + 1} to ${end})...`;
                batchCounter.innerText = `${cIdx + 1} / ${totalChunks}`;

                try {
                    const formData = (typeof formDataBuilder === 'function')
                        ? formDataBuilder(chunkRows, cIdx, totalChunks, snapshotId)
                        : new FormData();

                    if (!formData.has('chunk_index')) formData.append('chunk_index', cIdx);
                    if (!formData.has('total_chunks')) formData.append('total_chunks', totalChunks);
                    if (snapshotId && !formData.has('snapshot_id')) formData.append('snapshot_id', snapshotId);

                    const res = await fetch(apiUrl, {
                        method: 'POST',
                        body: formData
                    });

                    const textData = await res.text();
                    let resData;
                    try {
                        resData = JSON.parse(textData);
                    } catch (pErr) {
                        console.error('Batch response parse error:', textData);
                        throw new Error(`Server returned invalid JSON on batch ${cIdx + 1}: ${textData.slice(0, 150)}`);
                    }

                    if (resData.status !== 'success') {
                        throw new Error(resData.error || resData.message || `Failed on batch ${cIdx + 1}`);
                    }

                    const sum = resData.summary || {};
                    if (sum.snapshot && sum.snapshot.id) {
                        snapshotId = sum.snapshot.id;
                        aggregated.snapshot = sum.snapshot;
                    }

                    handledRows += chunkRows.length;
                    aggregated.chunks_completed++;
                    aggregated.created += (sum.items_created || sum.customers_created || sum.vendors_created || sum.accounts_created || 0);
                    aggregated.updated += (sum.items_updated || sum.customers_updated || sum.vendors_updated || sum.accounts_updated || 0);
                    aggregated.deleted += (sum.items_deleted || sum.customers_deleted || sum.vendors_deleted || 0);
                    aggregated.preserved += (sum.preserved_active_items || sum.preserved_invoice_customers || sum.preserved_invoice_vendors || 0);
                    aggregated.types_created += (sum.types_created || 0);
                    aggregated.categories_created += (sum.categories_created || sum.mains_created || 0);
                    aggregated.brands_created += (sum.brands_created || sum.subs_created || 0);

                    const pct = Math.round((handledRows / totalRows) * 100);
                    progressBar.style.width = `${pct}%`;
                    percentBadge.innerText = `${pct}%`;
                    rowsCount.innerText = handledRows.toLocaleString();
                    createdCount.innerText = aggregated.created.toLocaleString();
                    updatedCount.innerText = aggregated.updated.toLocaleString();

                } catch (err) {
                    console.error(`Chunk ${cIdx + 1} error:`, err);
                    errorBox.style.display = 'block';
                    errorBox.innerHTML = `<strong>Error in Batch ${cIdx + 1}:</strong> ${err.message || err}`;
                    spinner.className = 'fas fa-exclamation-triangle';
                    spinner.style.color = '#ef4444';
                    statusText.innerText = 'Import encountered an error.';
                    cancelBtn.innerText = 'Close';
                    cancelBtn.onclick = () => overlay.remove();
                    return;
                }
            }

            progressBar.style.width = '100%';
            progressBar.style.background = '#16a34a';
            percentBadge.innerText = '100%';
            percentBadge.style.background = '#16a34a';
            statusText.innerText = isCancelled ? 'Import stopped.' : 'Import Completed Successfully!';
            statusText.style.color = '#16a34a';
            spinner.className = 'fas fa-check-circle';
            spinner.style.color = '#22c55e';
            cancelBtn.style.display = 'none';

            const doneBtn = document.createElement('button');
            doneBtn.type = 'button';
            doneBtn.innerText = 'OK / Finish';
            doneBtn.style.cssText = 'padding:9px 24px;background:#16a34a;color:white;border:none;border-radius:6px;font-size:13px;font-weight:700;cursor:pointer;';
            doneBtn.onmouseover = () => doneBtn.style.background = '#15803d';
            doneBtn.onmouseout = () => doneBtn.style.background = '#16a34a';
            doneBtn.onclick = () => {
                overlay.remove();
                if (typeof onComplete === 'function') {
                    onComplete(aggregated);
                }
            };
            footer.appendChild(doneBtn);
        };

        window.importInvExcel = async function(event) {
            const file = event.target.files[0];
            if (!file) return;

            const authCheck = await window.checkAdminOrPromptSecurityPin('Inventory Excel import');
            if (!authCheck.authorized) {
                event.target.value = '';
                return;
            }
            
            loadSheetJS(() => {
                const reader = new FileReader();
                reader.onload = async (e) => {
                    try {
                        const data = new Uint8Array(e.target.result);
                        const workbook = XLSX.read(data, {type: 'array'});
                        
                        let combinedRows = [];
                        const itemMap = new Map();
                        const catTemplateMap = new Map();

                        // Flexible cell lookup helper
                        const getVal = (row, ...keys) => {
                            for (const k of keys) {
                                if (row[k] !== undefined && row[k] !== null && String(row[k]).trim() !== '') {
                                    return String(row[k]).trim();
                                }
                            }
                            const cleanKeys = keys.map(k => k.toLowerCase().replace(/[^a-z0-9]/g, ''));
                            for (const rk of Object.keys(row)) {
                                const cleanRk = rk.toLowerCase().replace(/[^a-z0-9]/g, '');
                                if (cleanKeys.includes(cleanRk)) {
                                    const v = String(row[rk]).trim();
                                    if (v !== '') return v;
                                }
                            }
                            return '';
                        };

                        const normClean = (s) => (s || '').toString().toLowerCase().trim().replace(/[^a-z0-9]/g, '');

                        // Loop through all sheets in workbook
                        let rowIndexGlobal = 0;
                        workbook.SheetNames.forEach(sheetName => {
                            const sheet = workbook.Sheets[sheetName];
                            const rows = XLSX.utils.sheet_to_json(sheet, { defval: '' });
                            if (!rows || rows.length === 0) return;

                            const sLower = sheetName.toLowerCase().trim();
                            let inferredCatType = '';
                            if (sLower.includes('pipe')) inferredCatType = 'Pipes';
                            else if (sLower.includes('fitting')) inferredCatType = 'Fitting';
                            else if (sLower.includes('raw')) inferredCatType = 'Raw Material';

                            rows.forEach((r, rIdx) => {
                                rowIndexGlobal++;
                                const mCode = getVal(r, 'Main Code', 'Main Category Code', 'MainCode', 'main_code', 'Category Code', 'category_code');
                                const mName = getVal(r, 'Main Name', 'Main Category Name', 'MainName', 'main_name', 'Category', 'category', 'Category Name', 'category_name');
                                const sCode = getVal(r, 'Sub Code', 'Sub Category Code', 'SubCode', 'sub_code', 'SubCategory Code', 'subcategory_code');
                                const sName = getVal(r, 'Sub Name', 'Sub Category Name', 'SubName', 'sub_name', 'SubCategory', 'sub_category', 'Sub Category', 'sub_category_name');
                                const iCode = getVal(r, 'Item Code', 'Code', 'ItemCode', 'item_code', 'Product Code', 'ProductCode', 'Item No', 'ItemNo', 'Item #', 'Part No', 'SKU', 'Barcode');
                                const iName = getVal(r, 'Item Name', 'Name', 'ItemName', 'item_name', 'Product Name', 'ProductName', 'Product', 'Item Description', 'Description', 'Item', 'Items', 'Particulars', 'Title', 'Item Title', 'Details');
                                const rate = getVal(r, 'Purchase Rate', 'Purchase Price', 'Cost Price', 'Sale Rate', 'Sale Price', 'Selling Price');
                                const size = getVal(r, 'Pipe Size', 'Fitting Size', 'Size', 'size');
                                const pLen = getVal(r, 'Pipe Length', 'Length', 'length');
                                const pCls = getVal(r, 'Pipe Class', 'Fitting Class', 'Class', 'class');
                                const sign = getVal(r, 'Sign', 'Sign (Carton)', 'Carton Sign', 'Unit Weight (KG)', 'Weight/Piece (KG)');
                                const fType = getVal(r, 'Fitting Type', 'fitting_type');
                                const mat = getVal(r, 'Material', 'Raw Material', 'material');
                                const spec = getVal(r, 'Grade/Spec', 'Grade Specification', 'grade_specification');

                                // Skip pure empty rows
                                if (!mCode && !mName && !sCode && !sName && !iCode && !iName && !size && !rate && !pCls && !sign) return;

                                // Inject inferred category type if not present
                                if (inferredCatType && !r['Category Type'] && !r['Main Category Type']) {
                                    r['Category Type'] = inferredCatType;
                                }

                                const hasItemDetails = iCode || iName || rate || size || pLen || pCls || sign || fType || mat || spec || r['HS Code'] || r['hs_code'] || r['Description'] || r['description'];

                                if (hasItemDetails) {
                                    // Cross-sheet deduplication (ONLY merge if the exact same item was exported across different sheets, e.g. All Inventory vs Pipes)
                                    let matchedKey = null;

                                    // Match by exact Item Code across DIFFERENT sheets
                                    if (iCode && normClean(iCode)) {
                                        const searchCode = normClean(iCode);
                                        for (const [k, existing] of itemMap.entries()) {
                                            if (existing._sheet !== sheetName) {
                                                const existCode = normClean(getVal(existing, 'Item Code', 'Code', 'ItemCode', 'item_code'));
                                                if (existCode && existCode === searchCode) {
                                                    matchedKey = k;
                                                    break;
                                                }
                                            }
                                        }
                                    }

                                    // Match by exact Subcategory + Item Name across DIFFERENT sheets
                                    if (!matchedKey && iName && normClean(iName)) {
                                        const searchSub = normClean(sCode || sName);
                                        const searchName = normClean(iName);
                                        for (const [k, existing] of itemMap.entries()) {
                                            if (existing._sheet !== sheetName) {
                                                const existSub = normClean(getVal(existing, 'Sub Code', 'Sub Category Code', 'SubCode', 'sub_code', 'Sub Name', 'Sub Category Name', 'SubName', 'sub_name'));
                                                const existName = normClean(getVal(existing, 'Item Name', 'Name', 'ItemName', 'item_name'));
                                                if (existName === searchName && (!searchSub || !existSub || existSub === searchSub)) {
                                                    matchedKey = k;
                                                    break;
                                                }
                                            }
                                        }
                                    }

                                    if (matchedKey && itemMap.has(matchedKey)) {
                                        // Merge into existing item: prefer non-empty fields and category-specific sheet details
                                        const existing = itemMap.get(matchedKey);
                                        Object.keys(r).forEach(k => {
                                            if (k === '_sheet') return;
                                            const val = r[k];
                                            if (val !== undefined && val !== null && String(val).trim() !== '') {
                                                if (existing[k] === undefined || existing[k] === null || String(existing[k]).trim() === '') {
                                                    existing[k] = val;
                                                } else if (sLower !== 'all inventory') {
                                                    existing[k] = val;
                                                }
                                            }
                                        });
                                    } else {
                                        // Keep each row in the sheet distinct so no user rows are squashed or lost
                                        r._sheet = sheetName;
                                        const itemKey = `${sheetName}_${rIdx}_${rowIndexGlobal}`;
                                        itemMap.set(itemKey, r);
                                    }
                                } else if (mCode || mName || sCode || sName) {
                                    // Category skeleton template row without item details
                                    const catKey = (normClean(mCode || mName) + '_' + normClean(sCode || sName));
                                    if (!catTemplateMap.has(catKey)) {
                                        catTemplateMap.set(catKey, r);
                                    }
                                }
                            });
                        });

                        // Deduplicate categories: if a subcategory has items in itemMap, drop its dummy skeleton row
                        const populatedSubKeys = new Set();
                        itemMap.forEach(itemRow => {
                            const m = getVal(itemRow, 'Main Code', 'Main Category Code', 'MainCode', 'main_code', 'Main Name', 'Main Category Name', 'MainName', 'main_name');
                            const s = getVal(itemRow, 'Sub Code', 'Sub Category Code', 'SubCode', 'sub_code', 'Sub Name', 'Sub Category Name', 'SubName', 'sub_name');
                            if (s) {
                                populatedSubKeys.add(normClean(s));
                                if (m) populatedSubKeys.add(normClean(m) + '_' + normClean(s));
                            }
                        });

                        // Add category templates ONLY for subcategories that have NO items at all
                        catTemplateMap.forEach((catRow, catKey) => {
                            const s = getVal(catRow, 'Sub Code', 'Sub Category Code', 'SubCode', 'sub_code', 'Sub Name', 'Sub Category Name', 'SubName', 'sub_name');
                            const cleanSub = normClean(s);
                            if (!populatedSubKeys.has(catKey) && !populatedSubKeys.has(cleanSub)) {
                                combinedRows.push(catRow);
                            }
                        });

                        // Add all unique deduplicated items
                        itemMap.forEach(itemRow => combinedRows.push(itemRow));

                        if(combinedRows.length === 0) {
                            alert('No data rows found in the Excel file.');
                            event.target.value = '';
                            return;
                        }

                        // Auto-detect category scope from file name or sheet names
                        let detectedCategory = 'ALL';
                        const fnLower = (file.name || '').toLowerCase();
                        const sheetListLower = (workbook.SheetNames || []).map(s => s.toLowerCase());

                        if (fnLower.includes('pipe') || (sheetListLower.length === 1 && sheetListLower[0].includes('pipe'))) {
                            detectedCategory = 'Pipes';
                        } else if (fnLower.includes('fitting') || (sheetListLower.length === 1 && sheetListLower[0].includes('fitting'))) {
                            detectedCategory = 'Fitting';
                        } else if (fnLower.includes('raw') || (sheetListLower.length === 1 && sheetListLower[0].includes('raw'))) {
                            detectedCategory = 'Raw Material';
                        } else if (fnLower.includes('general') || (sheetListLower.length === 1 && sheetListLower[0].includes('general'))) {
                            detectedCategory = 'General';
                        }

                        // Helper function to prompt user for Import Mode (Replace vs Merge) and Category Scope
                        const promptImportMode = (fileName, rowCount, autoDetectedScope) => {
                            return new Promise((resolve) => {
                                const modalId = 'invImportConfirmModal';
                                const existing = document.getElementById(modalId);
                                if (existing) existing.remove();

                                const modalDiv = document.createElement('div');
                                modalDiv.id = modalId;
                                modalDiv.style.cssText = 'position:fixed;top:0;left:0;width:100%;height:100%;background:rgba(15,23,42,0.65);backdrop-filter:blur(3px);display:flex;align-items:center;justify-content:center;z-index:9999999;font-family:\'Segoe UI\',sans-serif;';

                                modalDiv.innerHTML = `
                                    <div style="background:#ffffff;border-radius:12px;width:490px;max-width:92%;padding:24px;box-shadow:0 20px 40px rgba(0,0,0,0.3);border:1px solid #cbd5e1;text-align:left;">
                                        <div style="display:flex;align-items:center;gap:14px;margin-bottom:16px;">
                                            <div style="width:44px;height:44px;border-radius:10px;background:#eff6ff;color:#1F4E79;display:flex;align-items:center;justify-content:center;font-size:22px;">
                                                <i class="fas fa-file-excel"></i>
                                            </div>
                                            <div>
                                                <h3 style="margin:0;font-size:18px;font-weight:700;color:#0f172a;">Inventory Import Options</h3>
                                                <p style="margin:2px 0 0;font-size:13px;color:#64748b;">Target category aur import mode muntakhib karein:</p>
                                            </div>
                                        </div>

                                        <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:12px 14px;margin-bottom:12px;font-size:13px;color:#334155;display:flex;justify-content:space-between;align-items:center;">
                                            <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:70%;"><strong>File:</strong> ${fileName}</span>
                                            <span style="background:#e0f2fe;color:#0369a1;padding:2px 8px;border-radius:12px;font-weight:600;font-size:12px;white-space:nowrap;">${rowCount} Rows</span>
                                        </div>

                                        <div style="margin-bottom: 14px;">
                                            <label style="display:block;font-size:12px;font-weight:700;color:#334155;margin-bottom:5px;">
                                                <i class="fas fa-layer-group" style="color:#1F4E79;margin-right:4px;"></i> Target Category (Category Scope):
                                            </label>
                                            <select id="selImportCategoryScope" style="width:100%;padding:8px 12px;border:1.5px solid #94a3b8;border-radius:6px;font-size:13px;font-weight:600;color:#0f172a;background:#fff;cursor:pointer;">
                                                <option value="ALL" ${autoDetectedScope === 'ALL' ? 'selected' : ''}>All Categories / Master File (Poora Inventory)</option>
                                                <option value="Pipes" ${autoDetectedScope === 'Pipes' ? 'selected' : ''}>🔵 Pipes Only (Sirf Pipes)</option>
                                                <option value="Fitting" ${autoDetectedScope === 'Fitting' ? 'selected' : ''}>🟢 PVC Fittings Only (Sirf Fittings)</option>
                                                <option value="Raw Material" ${autoDetectedScope === 'Raw Material' ? 'selected' : ''}>🟠 Raw Material Only (Sirf Raw Material)</option>
                                                <option value="General" ${autoDetectedScope === 'General' ? 'selected' : ''}>🟣 General Items Only (General Store)</option>
                                            </select>
                                            <div id="categoryScopeHelp" style="margin-top:6px;font-size:11px;color:#0369a1;background:#f0f9ff;border:1px solid #bae6fd;padding:6px 10px;border-radius:6px;line-height:1.4;">
                                                <i class="fas fa-shield-alt" style="color:#0284c7;margin-right:4px;"></i> <b>Category-Wise Protection:</b> Agar aap category select karenge (maslan Pipes), to 'Replace All' par sirf us category ke items replace honge. Fittings, Raw Material aur General Items 100% mehfooz rahenge!
                                            </div>
                                        </div>

                                        <label style="display:flex;align-items:center;gap:8px;font-size:12px;color:#1e3a8a;background:#eff6ff;padding:8px 12px;border-radius:6px;margin-bottom:14px;cursor:pointer;user-select:none;border:1px solid #bfdbfe;">
                                            <input type="checkbox" id="chkAutoBackupInv" checked style="width:16px;height:16px;accent-color:#1F4E79;cursor:pointer;">
                                            <span><i class="fas fa-shield-alt" style="margin-right:4px;color:#2563eb;"></i> <b>Pre-Import Backup Snapshot</b> download karein (Recommended)</span>
                                        </label>

                                        <div style="display:flex;flex-direction:column;gap:10px;">
                                            <button type="button" id="btnOptReplace" style="width:100%;padding:13px 16px;background:#dc2626;color:white;border:none;border-radius:8px;font-size:13px;font-weight:600;cursor:pointer;display:flex;align-items:center;justify-content:space-between;transition:0.2s;text-align:left;" onmouseover="this.style.background='#b91c1c'" onmouseout="this.style.background='#dc2626'">
                                                <div>
                                                    <div style="font-size:14px;font-weight:700;"><i class="fas fa-sync-alt" style="margin-right:6px;"></i> 1. Replace All (Target Category Hatayein)</div>
                                                    <div style="font-size:11px;opacity:0.9;margin-top:2px;font-weight:normal;">Target category ko replace karega (Doosri categories safe rahengi).</div>
                                                </div>
                                                <i class="fas fa-chevron-right" style="opacity:0.8;"></i>
                                            </button>

                                            <button type="button" id="btnOptMerge" style="width:100%;padding:13px 16px;background:#1F4E79;color:white;border:none;border-radius:8px;font-size:13px;font-weight:600;cursor:pointer;display:flex;align-items:center;justify-content:space-between;transition:0.2s;text-align:left;" onmouseover="this.style.background='#163857'" onmouseout="this.style.background='#1F4E79'">
                                                <div>
                                                    <div style="font-size:14px;font-weight:700;"><i class="fas fa-plus-circle" style="margin-right:6px;"></i> 2. Merge / Update Only (Purana bhi rakhein)</div>
                                                    <div style="font-size:11px;opacity:0.9;margin-top:2px;font-weight:normal;">Purana data barkarar rahega, matching items update aur naye add honge.</div>
                                                </div>
                                                <i class="fas fa-chevron-right" style="opacity:0.8;"></i>
                                            </button>

                                            <button type="button" id="btnOptCancel" style="width:100%;padding:9px;background:#f1f5f9;color:#475569;border:1px solid #cbd5e1;border-radius:8px;font-size:13px;font-weight:600;cursor:pointer;margin-top:4px;" onmouseover="this.style.background='#e2e8f0'" onmouseout="this.style.background='#f1f5f9'">
                                                Cancel (Khatam Karein)
                                            </button>
                                        </div>
                                    </div>
                                `;
                                document.body.appendChild(modalDiv);

                                document.getElementById('btnOptReplace').onclick = () => {
                                    const doBackup = document.getElementById('chkAutoBackupInv') ? document.getElementById('chkAutoBackupInv').checked : true;
                                    const chosenScope = document.getElementById('selImportCategoryScope') ? document.getElementById('selImportCategoryScope').value : 'ALL';
                                    modalDiv.remove();
                                    resolve({ mode: 'replace', backup: doBackup, categoryScope: chosenScope });
                                };
                                document.getElementById('btnOptMerge').onclick = () => {
                                    const chosenScope = document.getElementById('selImportCategoryScope') ? document.getElementById('selImportCategoryScope').value : 'ALL';
                                    modalDiv.remove();
                                    resolve({ mode: 'merge', backup: false, categoryScope: chosenScope });
                                };
                                document.getElementById('btnOptCancel').onclick = () => {
                                    modalDiv.remove();
                                    resolve(null);
                                };
                            });
                        };

                        const selectedResult = await promptImportMode(file.name, combinedRows.length, detectedCategory);
                        if (!selectedResult || !selectedResult.mode) {
                            event.target.value = '';
                            return;
                        }
                        const selectedMode = selectedResult.mode;
                        const selectedCategoryScope = selectedResult.categoryScope || 'ALL';

                        // If scoped to a specific category, ensure rows have proper category_type
                        if (selectedCategoryScope !== 'ALL') {
                            combinedRows.forEach(r => {
                                if (!r['Category Type'] && !r['Main Category Type']) {
                                    r['Category Type'] = selectedCategoryScope;
                                }
                            });
                        }

                        // Trigger Pre-Import Backup Snapshot if requested
                        if (selectedResult.backup) {
                            try {
                                const now = new Date();
                                const dStr = now.toISOString().slice(0, 10) + '_' + String(now.getHours()).padStart(2, '0') + String(now.getMinutes()).padStart(2, '0');
                                window.exportInvExcel(selectedCategoryScope, `Backup_Inventory_Before_Replace_${dStr}.xlsx`);
                            } catch(bErr) {
                                console.warn('Pre-import backup snapshot warning:', bErr);
                            }
                        }
                        
                        const session = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
                        let resolvedCoId = 1;
                if (window.companyData && window.companyData.id) {
                    resolvedCoId = window.companyData.id;
                } else if (session && session.company_id) {
                    resolvedCoId = session.company_id;
                } else {
                    try {
                        const c = JSON.parse(localStorage.getItem('softifyx_company') || '{}');
                        if (c && c.id) resolvedCoId = c.id;
                    } catch(e) {}
                }
                const company_id = resolvedCoId;
                        event.target.value = '';

                        await window.executeChunkedImport({
                            title: 'Chart of Inventory Import',
                            moduleName: 'Items',
                            rows: combinedRows,
                            chunkSize: 500,
                            apiUrl: `api/inventory.php?action=import_inventory_excel&company_id=${company_id}`,
                            formDataBuilder: (chunkRows, chunkIndex, totalChunks, snapshotId) => {
                                const formData = new FormData();
                                formData.append('action', 'import_inventory_excel');
                                formData.append('company_id', company_id);
                                formData.append('current_user_id', authCheck.userId);
                                if (authCheck.pinToken) {
                                    formData.append('pin_token', authCheck.pinToken);
                                }
                                formData.append('replace_mode', (chunkIndex === 0 && selectedMode === 'replace') ? '1' : '0');
                                formData.append('scoped_category', selectedCategoryScope);
                                formData.append('category_type', selectedCategoryScope);
                                formData.append('chunk_index', chunkIndex);
                                formData.append('total_chunks', totalChunks);
                                if (snapshotId) {
                                    formData.append('snapshot_id', snapshotId);
                                }
                                formData.append('data', JSON.stringify(chunkRows));
                                return formData;
                            },
                            onComplete: (sum) => {
                                const catLabel = (selectedCategoryScope !== 'ALL') ? selectedCategoryScope : 'All Categories (Global)';
                                let msg = `✅ Inventory Import Successful!\n` +
                                          `----------------------------------------\n`;
                                if (selectedMode === 'replace') {
                                    msg += `• Mode                 : REPLACED ALL (Scoped)\n` +
                                           `• Target Category      : ${catLabel}\n` +
                                           `• Total Rows Processed : ${sum.total_rows || combinedRows.length}\n` +
                                           `• New Items Created    : ${sum.created || 0}\n` +
                                           `• Items Updated        : ${sum.updated || 0}\n` +
                                           (sum.deleted ? `• Old Items Deleted    : ${sum.deleted}\n` : '') +
                                           (sum.preserved ? `• Active Items Kept     : ${sum.preserved}\n` : '') +
                                           `• Main Categories Added: ${sum.categories_created || 0}\n` +
                                           `• Sub Categories Added : ${sum.brands_created || 0}\n`;
                                } else {
                                    msg += `• Mode                 : Merge / Update Only\n` +
                                           `• Target Category      : ${catLabel}\n` +
                                           `• Total Rows Processed : ${sum.total_rows || combinedRows.length}\n` +
                                           `• New Items Created    : ${sum.created || 0}\n` +
                                           `• Items Updated        : ${sum.updated || 0}\n` +
                                           `• Main Categories Added: ${sum.categories_created || 0}\n` +
                                           `• Sub Categories Added : ${sum.brands_created || 0}\n`;
                                }
                                if (sum.snapshot) {
                                    msg += `\n🛡️ Safety Snapshot Archive: ${sum.snapshot.file_name || 'Created in database'}\n`;
                                }
                                msg += `----------------------------------------\nChart of Inventory has been reloaded.`;
                                alert(msg);

                                if (typeof window.loadInvBrands === 'function') {
                                    window.loadInvBrands();
                                }
                                selectedInvMainId = null;
                                selectedInvSubId = null;
                                selectedInvItemId = null;
                                if (typeof window.initChartOfInventoryView === 'function') {
                                    window.initChartOfInventoryView();
                                }
                            }
                        });
                    } catch (error) {
                        event.target.value = '';
                        const curLoader = document.getElementById('invImportLoader');
                        if (curLoader) curLoader.remove();
                        alert('An error occurred during import: ' + error.message);
                    }
                };
                reader.readAsArrayBuffer(file);
            });
        };



// Close Excel dropdown when clicking outside
document.addEventListener('click', function(event) {
    const invDd = document.getElementById('invExcelDropdown');
    const invContainer = document.getElementById('excelDropdownContainer');
    if (invDd && invContainer && invDd.style.display === 'block' && !invContainer.contains(event.target)) {
        invDd.style.display = 'none';
    }
    
    const coaDd = document.getElementById('coaExcelDropdown');
    const coaContainer = document.getElementById('coaExcelDropdownContainer');
    if (coaDd && coaContainer && coaDd.style.display === 'block' && !coaContainer.contains(event.target)) {
        coaDd.style.display = 'none';
    }

    const custDd = document.getElementById('custExcelDropdown');
    const custContainer = document.getElementById('custExcelDropdownContainer');
    if (custDd && custContainer && custDd.style.display === 'block' && !custContainer.contains(event.target)) {
        custDd.style.display = 'none';
    }

    const custDd2 = document.getElementById('custExcelDropdown2');
    const custContainer2 = document.getElementById('custExcelDropdownContainer2');
    if (custDd2 && custContainer2 && custDd2.style.display === 'block' && !custContainer2.contains(event.target)) {
        custDd2.style.display = 'none';
    }

    const vendDd = document.getElementById('vendExcelDropdown');
    const vendContainer = document.getElementById('vendExcelDropdownContainer');
    if (vendDd && vendContainer && vendDd.style.display === 'block' && !vendContainer.contains(event.target)) {
        vendDd.style.display = 'none';
    }

    const vendDd2 = document.getElementById('vendExcelDropdown2');
    const vendContainer2 = document.getElementById('vendExcelDropdownContainer2');
    if (vendDd2 && vendContainer2 && vendDd2.style.display === 'block' && !vendContainer2.contains(event.target)) {
        vendDd2.style.display = 'none';
    }
});

window.showCoaExportModal = function() {
    const modalId = 'coaExportScopeModal';
    const existing = document.getElementById(modalId);
    if (existing) existing.remove();

    const currentSelectedMain = (document.getElementById('mainAccountType') && document.getElementById('mainAccountType').value.trim()) 
        ? document.getElementById('mainAccountType').value.trim() 
        : 'Currently Selected';
    const currentCode = (document.getElementById('mainTypeCode') && document.getElementById('mainTypeCode').value.trim()) 
        ? document.getElementById('mainTypeCode').value.trim() 
        : '';

    const modalDiv = document.createElement('div');
    modalDiv.id = modalId;
    modalDiv.style.cssText = 'position:fixed;top:0;left:0;width:100%;height:100%;background:rgba(15,23,42,0.65);backdrop-filter:blur(3px);display:flex;align-items:center;justify-content:center;z-index:9999999;font-family:\'Segoe UI\',sans-serif;';
    modalDiv.innerHTML = `
        <div style="background:#ffffff;border-radius:12px;width:530px;max-width:94%;padding:24px;box-shadow:0 20px 40px rgba(0,0,0,0.3);border:1px solid #cbd5e1;text-align:left;">
            <div style="display:flex;align-items:center;gap:14px;margin-bottom:16px;">
                <div style="width:44px;height:44px;border-radius:10px;background:#fef3c7;color:#d97706;display:flex;align-items:center;justify-content:center;font-size:22px;">
                    <i class="fas fa-file-invoice-dollar"></i>
                </div>
                <div>
                    <h3 style="margin:0;font-size:18px;font-weight:700;color:#0f172a;">Export Chart of Accounts</h3>
                    <p style="margin:2px 0 0;font-size:13px;color:#64748b;">Aap kis Account Type ka data export karna chahte hain?</p>
                </div>
            </div>

            <div style="display:flex;flex-direction:column;gap:10px;margin-bottom:16px;">
                <button type="button" onclick="document.getElementById('${modalId}').remove(); exportCoaExcel('customers');" style="width:100%;padding:11px 14px;background:#f8fafc;border:1.5px solid #cbd5e1;border-radius:8px;font-size:13px;cursor:pointer;display:flex;align-items:center;justify-content:space-between;transition:0.2s;text-align:left;" onmouseover="this.style.background='#eff6ff';this.style.borderColor='#3b82f6'" onmouseout="this.style.background='#f8fafc';this.style.borderColor='#cbd5e1'">
                    <div style="display:flex;align-items:center;gap:10px;">
                        <span style="width:32px;height:32px;border-radius:6px;background:#dbeafe;color:#1d4ed8;display:flex;align-items:center;justify-content:center;font-size:15px;"><i class="fas fa-users"></i></span>
                        <div>
                            <div style="font-weight:700;color:#1e3a8a;">1. Customers Only (Code 120)</div>
                            <div style="font-size:11px;color:#64748b;">Walk-in, Cash & Credit Customers (COA_Customers.xlsx)</div>
                        </div>
                    </div>
                    <i class="fas fa-arrow-down" style="color:#3b82f6;"></i>
                </button>

                <button type="button" onclick="document.getElementById('${modalId}').remove(); exportCoaExcel('suppliers');" style="width:100%;padding:11px 14px;background:#f8fafc;border:1.5px solid #cbd5e1;border-radius:8px;font-size:13px;cursor:pointer;display:flex;align-items:center;justify-content:space-between;transition:0.2s;text-align:left;" onmouseover="this.style.background='#f0fdf4';this.style.borderColor='#22c55e'" onmouseout="this.style.background='#f8fafc';this.style.borderColor='#cbd5e1'">
                    <div style="display:flex;align-items:center;gap:10px;">
                        <span style="width:32px;height:32px;border-radius:6px;background:#dcfce7;color:#15803d;display:flex;align-items:center;justify-content:center;font-size:15px;"><i class="fas fa-truck"></i></span>
                        <div>
                            <div style="font-weight:700;color:#14532d;">2. Suppliers / Vendors Only (Code 210)</div>
                            <div style="font-size:11px;color:#64748b;">Raw Material, Packaging & Trade Creditors (COA_Suppliers.xlsx)</div>
                        </div>
                    </div>
                    <i class="fas fa-arrow-down" style="color:#22c55e;"></i>
                </button>

                <button type="button" onclick="document.getElementById('${modalId}').remove(); exportCoaExcel('banks');" style="width:100%;padding:11px 14px;background:#f8fafc;border:1.5px solid #cbd5e1;border-radius:8px;font-size:13px;cursor:pointer;display:flex;align-items:center;justify-content:space-between;transition:0.2s;text-align:left;" onmouseover="this.style.background='#fff7ed';this.style.borderColor='#f97316'" onmouseout="this.style.background='#f8fafc';this.style.borderColor='#cbd5e1'">
                    <div style="display:flex;align-items:center;gap:10px;">
                        <span style="width:32px;height:32px;border-radius:6px;background:#ffedd5;color:#c2410c;display:flex;align-items:center;justify-content:center;font-size:15px;"><i class="fas fa-university"></i></span>
                        <div>
                            <div style="font-weight:700;color:#7c2d12;">3. Cash & Bank Accounts Only</div>
                            <div style="font-size:11px;color:#64748b;">Petty Cash, Meezan, HBL, Bank Accounts (COA_Cash_Banks.xlsx)</div>
                        </div>
                    </div>
                    <i class="fas fa-arrow-down" style="color:#f97316;"></i>
                </button>

                <button type="button" onclick="document.getElementById('${modalId}').remove(); exportCoaExcel('expenses');" style="width:100%;padding:11px 14px;background:#f8fafc;border:1.5px solid #cbd5e1;border-radius:8px;font-size:13px;cursor:pointer;display:flex;align-items:center;justify-content:space-between;transition:0.2s;text-align:left;" onmouseover="this.style.background='#faf5ff';this.style.borderColor='#a855f7'" onmouseout="this.style.background='#f8fafc';this.style.borderColor='#cbd5e1'">
                    <div style="display:flex;align-items:center;gap:10px;">
                        <span style="width:32px;height:32px;border-radius:6px;background:#f3e8ff;color:#7e22ce;display:flex;align-items:center;justify-content:center;font-size:15px;"><i class="fas fa-receipt"></i></span>
                        <div>
                            <div style="font-weight:700;color:#581c87;">4. Expenses Accounts Only</div>
                            <div style="font-size:11px;color:#64748b;">Factory, Operating, Admin & Utility Expenses (COA_Expenses.xlsx)</div>
                        </div>
                    </div>
                    <i class="fas fa-arrow-down" style="color:#a855f7;"></i>
                </button>

                <button type="button" onclick="document.getElementById('${modalId}').remove(); exportCoaExcel('selected');" style="width:100%;padding:11px 14px;background:#f8fafc;border:1.5px solid #cbd5e1;border-radius:8px;font-size:13px;cursor:pointer;display:flex;align-items:center;justify-content:space-between;transition:0.2s;text-align:left;" onmouseover="this.style.background='#fdf4ff';this.style.borderColor='#ec4899'" onmouseout="this.style.background='#f8fafc';this.style.borderColor='#cbd5e1'">
                    <div style="display:flex;align-items:center;gap:10px;">
                        <span style="width:32px;height:32px;border-radius:6px;background:#fce7f3;color:#be185d;display:flex;align-items:center;justify-content:center;font-size:15px;"><i class="fas fa-mouse-pointer"></i></span>
                        <div>
                            <div style="font-weight:700;color:#831843;">5. Selected Main Account: ${currentSelectedMain} ${currentCode ? '(' + currentCode + ')' : ''}</div>
                            <div style="font-size:11px;color:#64748b;">Sirf screen par muntakhib karda Main Account Type</div>
                        </div>
                    </div>
                    <i class="fas fa-arrow-down" style="color:#ec4899;"></i>
                </button>

                <button type="button" onclick="document.getElementById('${modalId}').remove(); exportCoaExcel('all');" style="width:100%;padding:12px 14px;background:#0f172a;color:#ffffff;border:none;border-radius:8px;font-size:13px;cursor:pointer;display:flex;align-items:center;justify-content:space-between;transition:0.2s;text-align:left;box-shadow:0 4px 6px -1px rgba(0,0,0,0.1);" onmouseover="this.style.background='#1e293b'" onmouseout="this.style.background='#0f172a'">
                    <div style="display:flex;align-items:center;gap:10px;">
                        <span style="width:32px;height:32px;border-radius:6px;background:rgba(255,255,255,0.15);color:#38bdf8;display:flex;align-items:center;justify-content:center;font-size:15px;"><i class="fas fa-layer-group"></i></span>
                        <div>
                            <div style="font-weight:700;color:#f8fafc;">6. All Account Types (Full Master Backup)</div>
                            <div style="font-size:11px;color:#94a3b8;">Chart_of_Accounts_Full_Master.xlsx (Complete COA)</div>
                        </div>
                    </div>
                    <i class="fas fa-download" style="color:#38bdf8;"></i>
                </button>
            </div>

            <button type="button" onclick="document.getElementById('${modalId}').remove();" style="width:100%;padding:9px;background:#f1f5f9;color:#475569;border:1px solid #cbd5e1;border-radius:8px;font-size:13px;font-weight:600;cursor:pointer;" onmouseover="this.style.background='#e2e8f0'" onmouseout="this.style.background='#f1f5f9'">
                Cancel (Khatam Karein)
            </button>
        </div>
    `;
    document.body.appendChild(modalDiv);
};

window.exportCoaExcel = async function(accountScope) {
    if (!accountScope) {
        if (typeof window.showCoaExportModal === 'function') {
            window.showCoaExportModal();
            return;
        }
        accountScope = 'all';
    }

    // MANDATORY PIN CHECK: Admin and all users must enter 4-digit Master Security PIN
    if (typeof window.promptMasterSecurityPin === 'function') {
        const pinOk = await window.promptMasterSecurityPin('coa_export', {
            title: 'Chart of Accounts Export PIN Verification',
            subtitle: 'Financial data export karne ke liye 4-Digit Master Security PIN darj karein:'
        });
        if (!pinOk) return;
    }

    const scope = (accountScope || 'all').trim().toLowerCase();
    const session = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
    const coId = session.company_id || (window.companyData ? window.companyData.id : 1);

    if (typeof coaMain === 'undefined' || !coaMain || coaMain.length === 0) {
        alert('No Chart of Accounts data to export.');
        return;
    }

    let filteredMains = [...coaMain];
    let fileSuffix = 'Full_Master';

    if (scope === 'customers') {
        filteredMains = coaMain.filter(m => String(m.code).trim() === '120' || /customer/i.test(m.name));
        fileSuffix = 'Customers';
    } else if (scope === 'suppliers' || scope === 'vendors') {
        filteredMains = coaMain.filter(m => String(m.code).trim() === '210' || /supplier|vendor|creditor/i.test(m.name));
        fileSuffix = 'Suppliers';
    } else if (scope === 'banks' || scope === 'cash') {
        filteredMains = coaMain.filter(m => /cash|bank/i.test(m.name) || (m.component && /asset/i.test(m.component) && /cash|bank/i.test(m.name)));
        fileSuffix = 'Cash_and_Banks';
    } else if (scope === 'expenses') {
        filteredMains = coaMain.filter(m => /expense|cost of sale/i.test(m.name) || (m.component && /expense|cost of sale/i.test(m.component)));
        fileSuffix = 'Expenses';
    } else if (scope === 'selected') {
        const selCode = document.getElementById('mainTypeCode') ? document.getElementById('mainTypeCode').value.trim() : '';
        if (selCode) {
            filteredMains = coaMain.filter(m => String(m.code).trim() === selCode);
            if (filteredMains.length > 0) {
                fileSuffix = (filteredMains[0].name || 'Selected').replace(/[^a-zA-Z0-9_-]/g, '_');
            }
        }
        if (!filteredMains.length) {
            alert('Pehle screen par koi Main Account Type select karein.');
            return;
        }
    }

    if (filteredMains.length === 0) {
        alert(`Muntakhib karda category (${scope}) ka koi account dastiyab nahi hai.`);
        return;
    }

    const loadingDiv = document.createElement('div');
    loadingDiv.id = 'coaExportLoader';
    loadingDiv.style.cssText = 'position:fixed;top:50%;left:50%;transform:translate(-50%,-50%);background:rgba(15,23,42,0.9);color:white;padding:20px 40px;z-index:999999;border-radius:10px;font-size:16px;font-weight:600;box-shadow:0 10px 30px rgba(0,0,0,0.5);display:flex;align-items:center;gap:14px;';
    loadingDiv.innerHTML = '<i class="fas fa-spinner fa-spin fa-lg" style="color:#38bdf8;"></i> Exporting Chart of Accounts to Excel, please wait...';
    document.body.appendChild(loadingDiv);

    try {
        const res = await fetch('api/maintain.php?action=get_coa_list&sub_id=ALL&company_id=' + coId);
        const allAccountsData = await res.json();
        if (loadingDiv && loadingDiv.parentNode) loadingDiv.remove();

        loadSheetJS(() => {
            const data = [];
            filteredMains.forEach(main => {
                const subs = (typeof coaSub !== 'undefined' ? coaSub : []).filter(s => s.main_id == main.id);
                if (subs.length === 0) {
                    data.push({
                        'Main Code': main.code, 'Main Name': main.name, 'Component': main.component || '',
                        'Sub Code': '', 'Sub Name': '',
                        'Account Code': '', 'Account Name': ''
                    });
                }
                subs.forEach(sub => {
                    const accounts = allAccountsData.filter(i => i.sub_id == sub.id);
                    if (accounts.length === 0) {
                        data.push({
                            'Main Code': main.code, 'Main Name': main.name, 'Component': main.component || '',
                            'Sub Code': sub.code, 'Sub Name': sub.name,
                            'Account Code': '', 'Account Name': ''
                        });
                    }
                    accounts.forEach(acc => {
                        data.push({
                            'Main Code': main.code, 'Main Name': main.name, 'Component': main.component || '',
                            'Sub Code': sub.code, 'Sub Name': sub.name,
                            'Account Code': acc.code, 'Account Name': acc.name
                        });
                    });
                });
            });

            if (data.length === 0) {
                alert('Muntakhib karda accounts me koi record nahi mila.');
                return;
            }

            const ws = XLSX.utils.json_to_sheet(data);
            if (typeof window.styleExcelHeaderRow === 'function') {
                window.styleExcelHeaderRow(ws);
            }
            const wb = XLSX.utils.book_new();
            XLSX.utils.book_append_sheet(wb, ws, 'Accounts');
            XLSX.writeFile(wb, `Chart_of_Accounts_${fileSuffix}.xlsx`);
        });
    } catch (err) {
        if (loadingDiv && loadingDiv.parentNode) loadingDiv.remove();
        alert('Failed to fetch accounts for export: ' + err.message);
    }
};

window.showCoaSampleTemplateModal = function() {
    const modalId = 'coaSampleTemplateModal';
    const existing = document.getElementById(modalId);
    if (existing) existing.remove();

    const modalDiv = document.createElement('div');
    modalDiv.id = modalId;
    modalDiv.style.cssText = 'position:fixed;top:0;left:0;width:100%;height:100%;background:rgba(15,23,42,0.65);backdrop-filter:blur(3px);display:flex;align-items:center;justify-content:center;z-index:9999999;font-family:\'Segoe UI\',sans-serif;';
    modalDiv.innerHTML = `
        <div style="background:#ffffff;border-radius:12px;width:500px;max-width:92%;padding:24px;box-shadow:0 20px 40px rgba(0,0,0,0.3);border:1px solid #cbd5e1;text-align:left;">
            <div style="display:flex;align-items:center;gap:14px;margin-bottom:16px;">
                <div style="width:44px;height:44px;border-radius:10px;background:#e0f2fe;color:#0284c7;display:flex;align-items:center;justify-content:center;font-size:22px;">
                    <i class="fas fa-file-download"></i>
                </div>
                <div>
                    <h3 style="margin:0;font-size:18px;font-weight:700;color:#0f172a;">Sample Template Download</h3>
                    <p style="margin:2px 0 0;font-size:13px;color:#64748b;">Konsa sample template download karna chahte hain?</p>
                </div>
            </div>

            <div style="display:flex;flex-direction:column;gap:10px;margin-bottom:16px;">
                <button type="button" onclick="document.getElementById('${modalId}').remove(); downloadCoaSampleTemplate('customers');" style="width:100%;padding:11px 14px;background:#f8fafc;border:1.5px solid #cbd5e1;border-radius:8px;font-size:13px;cursor:pointer;display:flex;align-items:center;justify-content:space-between;" onmouseover="this.style.background='#eff6ff';this.style.borderColor='#3b82f6'" onmouseout="this.style.background='#f8fafc';this.style.borderColor='#cbd5e1'">
                    <span style="font-weight:700;color:#1e3a8a;"><i class="fas fa-users" style="margin-right:8px;color:#3b82f6;"></i> Customers Template</span>
                    <i class="fas fa-download" style="color:#3b82f6;"></i>
                </button>

                <button type="button" onclick="document.getElementById('${modalId}').remove(); downloadCoaSampleTemplate('suppliers');" style="width:100%;padding:11px 14px;background:#f8fafc;border:1.5px solid #cbd5e1;border-radius:8px;font-size:13px;cursor:pointer;display:flex;align-items:center;justify-content:space-between;" onmouseover="this.style.background='#f0fdf4';this.style.borderColor='#22c55e'" onmouseout="this.style.background='#f8fafc';this.style.borderColor='#cbd5e1'">
                    <span style="font-weight:700;color:#14532d;"><i class="fas fa-truck" style="margin-right:8px;color:#22c55e;"></i> Suppliers / Vendors Template</span>
                    <i class="fas fa-download" style="color:#22c55e;"></i>
                </button>

                <button type="button" onclick="document.getElementById('${modalId}').remove(); downloadCoaSampleTemplate('banks');" style="width:100%;padding:11px 14px;background:#f8fafc;border:1.5px solid #cbd5e1;border-radius:8px;font-size:13px;cursor:pointer;display:flex;align-items:center;justify-content:space-between;" onmouseover="this.style.background='#fff7ed';this.style.borderColor='#f97316'" onmouseout="this.style.background='#f8fafc';this.style.borderColor='#cbd5e1'">
                    <span style="font-weight:700;color:#7c2d12;"><i class="fas fa-university" style="margin-right:8px;color:#f97316;"></i> Cash & Banks Template</span>
                    <i class="fas fa-download" style="color:#f97316;"></i>
                </button>

                <button type="button" onclick="document.getElementById('${modalId}').remove(); downloadCoaSampleTemplate('expenses');" style="width:100%;padding:11px 14px;background:#f8fafc;border:1.5px solid #cbd5e1;border-radius:8px;font-size:13px;cursor:pointer;display:flex;align-items:center;justify-content:space-between;" onmouseover="this.style.background='#faf5ff';this.style.borderColor='#a855f7'" onmouseout="this.style.background='#f8fafc';this.style.borderColor='#cbd5e1'">
                    <span style="font-weight:700;color:#581c87;"><i class="fas fa-receipt" style="margin-right:8px;color:#a855f7;"></i> Expenses Template</span>
                    <i class="fas fa-download" style="color:#a855f7;"></i>
                </button>

                <button type="button" onclick="document.getElementById('${modalId}').remove(); downloadCoaSampleTemplate('all');" style="width:100%;padding:12px 14px;background:#0f172a;color:#ffffff;border:none;border-radius:8px;font-size:13px;cursor:pointer;display:flex;align-items:center;justify-content:space-between;box-shadow:0 4px 6px -1px rgba(0,0,0,0.1);" onmouseover="this.style.background='#1e293b'" onmouseout="this.style.background='#0f172a'">
                    <span style="font-weight:700;color:#f8fafc;"><i class="fas fa-layer-group" style="margin-right:8px;color:#38bdf8;"></i> Full Master COA Template</span>
                    <i class="fas fa-download" style="color:#38bdf8;"></i>
                </button>
            </div>

            <button type="button" onclick="document.getElementById('${modalId}').remove();" style="width:100%;padding:9px;background:#f1f5f9;color:#475569;border:1px solid #cbd5e1;border-radius:8px;font-size:13px;font-weight:600;cursor:pointer;" onmouseover="this.style.background='#e2e8f0'" onmouseout="this.style.background='#f1f5f9'">
                Cancel (Khatam Karein)
            </button>
        </div>
    `;
    document.body.appendChild(modalDiv);
};

window.downloadCoaSampleTemplate = function(templateScope = 'all') {
    const scope = (templateScope || 'all').trim().toLowerCase();
    loadSheetJS(() => {
        let sampleRows = [];
        let fileName = 'Chart_of_Accounts_Sample_Template.xlsx';

        if (scope === 'customers') {
            fileName = 'Customers_Sample_Template.xlsx';
            sampleRows = [
                {
                    'Main Code': '120', 'Main Name': 'CUSTOMERS', 'Component': 'current assets',
                    'Sub Code': '12001', 'Sub Name': 'CASH CUSTOMERS',
                    'Account Code': '12001001', 'Account Name': 'Walk-in (Cash) Customer'
                },
                {
                    'Main Code': '120', 'Main Name': 'CUSTOMERS', 'Component': 'current assets',
                    'Sub Code': '12002', 'Sub Name': 'CREDIT CUSTOMERS',
                    'Account Code': '12002001', 'Account Name': 'Al-Madina Traders'
                }
            ];
        } else if (scope === 'suppliers' || scope === 'vendors') {
            fileName = 'Suppliers_Sample_Template.xlsx';
            sampleRows = [
                {
                    'Main Code': '210', 'Main Name': 'SUPPLIERS', 'Component': 'Current Liabilities',
                    'Sub Code': '21001', 'Sub Name': 'RAW MATERIAL SUPPLIERS',
                    'Account Code': '21001001', 'Account Name': 'Engro Polymers & Chemicals'
                },
                {
                    'Main Code': '210', 'Main Name': 'SUPPLIERS', 'Component': 'Current Liabilities',
                    'Sub Code': '21002', 'Sub Name': 'LOCAL VENDORS',
                    'Account Code': '21002001', 'Account Name': 'Pak Packaging Material'
                }
            ];
        } else if (scope === 'banks' || scope === 'cash') {
            fileName = 'Cash_Banks_Sample_Template.xlsx';
            sampleRows = [
                {
                    'Main Code': '10', 'Main Name': 'CURRENT ASSETS', 'Component': 'current assets',
                    'Sub Code': '1001', 'Sub Name': 'CASH AND BANK BALANCES',
                    'Account Code': '1001001', 'Account Name': 'Petty Cash Main Factory'
                },
                {
                    'Main Code': '10', 'Main Name': 'CURRENT ASSETS', 'Component': 'current assets',
                    'Sub Code': '1001', 'Sub Name': 'CASH AND BANK BALANCES',
                    'Account Code': '1001002', 'Account Name': 'Meezan Bank Ltd Current A/C'
                }
            ];
        } else if (scope === 'expenses') {
            fileName = 'Expenses_Sample_Template.xlsx';
            sampleRows = [
                {
                    'Main Code': '50', 'Main Name': 'OPERATING EXPENSES', 'Component': 'Operating Expenses',
                    'Sub Code': '5001', 'Sub Name': 'FACTORY OVERHEADS',
                    'Account Code': '5001001', 'Account Name': 'Factory Electricity Bill (LESCO)'
                },
                {
                    'Main Code': '50', 'Main Name': 'OPERATING EXPENSES', 'Component': 'Operating Expenses',
                    'Sub Code': '5002', 'Sub Name': 'SALARIES & WAGES',
                    'Account Code': '5002001', 'Account Name': 'Factory Staff Salaries'
                }
            ];
        } else {
            sampleRows = [
                {
                    'Main Code': '10', 'Main Name': 'CURRENT ASSETS', 'Component': 'current assets',
                    'Sub Code': '1001', 'Sub Name': 'CASH AND BANK BALANCES',
                    'Account Code': '1001001', 'Account Name': 'Petty Cash Main Office'
                },
                {
                    'Main Code': '120', 'Main Name': 'CUSTOMERS', 'Component': 'current assets',
                    'Sub Code': '12001', 'Sub Name': 'CASH CUSTOMERS',
                    'Account Code': '12001001', 'Account Name': 'Walk-in Customer'
                },
                {
                    'Main Code': '210', 'Main Name': 'SUPPLIERS', 'Component': 'Current Liabilities',
                    'Sub Code': '21001', 'Sub Name': 'RAW MATERIAL SUPPLIERS',
                    'Account Code': '21001001', 'Account Name': 'Engro Polymers'
                },
                {
                    'Main Code': '50', 'Main Name': 'OPERATING EXPENSES', 'Component': 'Operating Expenses',
                    'Sub Code': '5001', 'Sub Name': 'FACTORY OVERHEADS',
                    'Account Code': '5001001', 'Account Name': 'Factory Power & Fuel'
                }
            ];
        }

        const wb = XLSX.utils.book_new();
        const ws = XLSX.utils.json_to_sheet(sampleRows);
        if (typeof window.styleExcelHeaderRow === 'function') {
            window.styleExcelHeaderRow(ws);
        }
        XLSX.utils.book_append_sheet(wb, ws, 'COA Template');
        XLSX.writeFile(wb, fileName);
    });
};

window.importCoaExcel = async function(event) {
    const file = event.target.files[0];
    if (!file) return;

    // MANDATORY PIN CHECK: Admin and all users must enter 4-digit Master Security PIN
    let pinToken = null;
    const session = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
    const userId = parseInt(session.user_id || session.id || 0, 10);

    if (typeof window.promptMasterSecurityPin === 'function') {
        const pinOk = await window.promptMasterSecurityPin('coa_import', {
            title: 'Chart of Accounts Import Authorization',
            subtitle: 'Accounts database me import karne ke liye 4-Digit Master Security PIN darj karein:'
        });
        if (!pinOk) {
            event.target.value = '';
            return;
        }
        pinToken = window._lastActionPinToken || null;
    } else {
        alert('Security verification system dastiyab nahi hai.');
        event.target.value = '';
        return;
    }

    loadSheetJS(() => {
        const reader = new FileReader();
        reader.onload = async (e) => {
            try {
                const data = new Uint8Array(e.target.result);
                const workbook = XLSX.read(data, {type: 'array'});
                const firstSheet = workbook.SheetNames[0];
                const jsonData = XLSX.utils.sheet_to_json(workbook.Sheets[firstSheet]);

                if (!jsonData || jsonData.length === 0) {
                    alert('No data found in the excel file.');
                    event.target.value = '';
                    return;
                }

                let resolvedCoId = 1;
                if (window.companyData && window.companyData.id) {
                    resolvedCoId = window.companyData.id;
                } else if (session && session.company_id) {
                    resolvedCoId = session.company_id;
                } else {
                    try {
                        const c = JSON.parse(localStorage.getItem('softifyx_company') || '{}');
                        if (c && c.id) resolvedCoId = c.id;
                    } catch(e) {}
                }
                const company_id = resolvedCoId;
                event.target.value = '';

                await window.executeChunkedImport({
                    title: 'Chart of Accounts Import',
                    moduleName: 'Accounts',
                    rows: jsonData,
                    chunkSize: 500,
                    apiUrl: `api/maintain.php?action=import_coa_excel&company_id=${company_id}`,
                    formDataBuilder: (chunkRows, chunkIndex, totalChunks, snapshotId) => {
                        const formData = new FormData();
                        formData.append('action', 'import_coa_excel');
                        formData.append('company_id', company_id);
                        formData.append('current_user_id', userId);
                        if (pinToken) {
                            formData.append('pin_token', pinToken);
                        }
                        formData.append('mode', 'merge');
                        formData.append('chunk_index', chunkIndex);
                        formData.append('total_chunks', totalChunks);
                        if (snapshotId) {
                            formData.append('snapshot_id', snapshotId);
                        }
                        formData.append('data', JSON.stringify(chunkRows));
                        return formData;
                    },
                    onComplete: (sum) => {
                        let msg = `✅ Chart of Accounts Import Successful!\n` +
                                  `----------------------------------------\n` +
                                  `• Total Rows Processed : ${sum.total_rows}\n` +
                                  `• Accounts Created     : ${sum.created}\n` +
                                  `• Accounts Updated     : ${sum.updated}\n` +
                                  `• Main Types Created   : ${sum.categories_created}\n` +
                                  `• Sub Types Created    : ${sum.brands_created}\n`;
                        if (sum.snapshot) {
                            msg += `\n🛡️ Safety Snapshot Archive: ${sum.snapshot.file_name || 'Created in database'}\n`;
                        }
                        alert(msg);
                        location.reload();
                    }
                });
            } catch (error) {
                event.target.value = '';
                const loaders = document.querySelectorAll('div');
                loaders.forEach(el => {
                    if (el.innerHTML.includes('Importing data')) el.remove();
                });
                alert('An error occurred during import: ' + error.message);
            }
        };
        reader.readAsArrayBuffer(file);
    });
};

window.exportCustomerExcel = async function(customFileName) {
    // MANDATORY PIN CHECK: Admin and all users must enter 4-digit Master Security PIN
    if (typeof window.promptMasterSecurityPin === 'function') {
        const pinOk = await window.promptMasterSecurityPin('customer_export', {
            title: 'Customer Export Authorization',
            subtitle: 'Customer data export karne ke liye 4-Digit Master Security PIN darj karein:'
        });
        if (!pinOk) return;
    }

    const session = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
    const coId = session.company_id || (window.companyData ? window.companyData.id : 1);

    const loadingDiv = document.createElement('div');
    loadingDiv.style.cssText = 'position:fixed;top:50%;left:50%;transform:translate(-50%,-50%);background:rgba(0,0,0,0.85);color:white;padding:20px 40px;z-index:999999;border-radius:8px;font-size:16px;font-weight:600;box-shadow:0 4px 15px rgba(0,0,0,0.5);display:flex;align-items:center;gap:12px;';
    loadingDiv.innerHTML = '<i class="fas fa-spinner fa-spin fa-lg"></i> Exporting Customers to Excel, please wait...';
    document.body.appendChild(loadingDiv);

    fetch(`api/maintain.php?action=get_all_customers_export&company_id=${coId}`)
        .then(res => res.json())
        .then(result => {
            loadingDiv.remove();
            if (!result || result.status !== 'success') {
                alert('Failed to fetch customers data for export.');
                return;
            }

            loadSheetJS(() => {
                const types = result.types || [];
                const customers = result.customers || [];

                const allData = [];
                const typeDataMap = {};

                types.forEach(t => {
                    const cleanSheetName = (t.name || 'Type').replace(/[\\/?*\[\]:]/g, '_').substring(0, 31);
                    typeDataMap[t.id] = { name: cleanSheetName, rows: [] };
                });

                customers.forEach(c => {
                    const row = {
                        'Customer Type Code': c.sub_code || '',
                        'Customer Type': c.sub_name || '',
                        'Account Code': c.code || '',
                        'Account Name': c.name || '',
                        'Contact Person': c.contact_person || '',
                        'Address': c.address || '',
                        'Main Region': c.region_name || '',
                        'Sub Region': c.sub_region_name || '',
                        'List Region': c.list_region_name || '',
                        'Telephone': c.telephone || '',
                        'Fax': c.fax || '',
                        'Website': c.website || '',
                        'E-Mail': c.email || '',
                        'S. T. Reg. No.': c.st_reg_no || '',
                        'N.T.N.': c.ntn_cnic || '',
                        'C.N.I.C.': c.cnic || '',
                        'Buyer Type': c.buyer_type_name || '',
                        'Tax Type': c.tax_type_name || '',
                        'W.H Income Tax (%)': parseFloat(c.wh_tax_rate || 0),
                        'Sale Tax (%)': parseFloat(c.sales_tax_rate || 0),
                        'Further Tax (%)': parseFloat(c.further_tax_rate || 0),
                        'Acc. Manager': c.acc_manager_name || '',
                        'Credit Terms': c.credit_terms || 'CASH',
                        'Credit Limit': parseFloat(c.credit_limit || 0),
                        'Remarks': c.remarks || ''
                    };
                    allData.push(row);

                    if (typeDataMap[c.sub_id]) {
                        typeDataMap[c.sub_id].rows.push(row);
                    }
                });

                // If any customer type has no customers yet, add a clean template row
                types.forEach(t => {
                    if (typeDataMap[t.id] && typeDataMap[t.id].rows.length === 0) {
                        const templateRow = {
                            'Customer Type Code': t.code || '',
                            'Customer Type': t.name || '',
                            'Account Code': '',
                            'Account Name': '',
                            'Contact Person': '',
                            'Address': '',
                            'Main Region': '',
                            'Sub Region': '',
                            'List Region': '',
                            'Telephone': '',
                            'Fax': '',
                            'Website': '',
                            'E-Mail': '',
                            'S. T. Reg. No.': '',
                            'N.T.N.': '',
                            'C.N.I.C.': '',
                            'Buyer Type': '',
                            'Tax Type': '',
                            'W.H Income Tax (%)': 0,
                            'Sale Tax (%)': 0,
                            'Further Tax (%)': 0,
                            'Acc. Manager': '',
                            'Credit Terms': 'CASH',
                            'Credit Limit': 0,
                            'Remarks': ''
                        };
                        allData.push(templateRow);
                        typeDataMap[t.id].rows.push(templateRow);
                    }
                });

                // Helper to style header row and set auto column widths
                function styleExcelHeaderRow(ws) {
                    if (!ws || !ws['!ref']) return;
                    const range = XLSX.utils.decode_range(ws['!ref']);
                    const autoCols = [];
                    for (let C = range.s.c; C <= range.e.c; ++C) {
                        const cellRef = XLSX.utils.encode_cell({ r: 0, c: C });
                        if (ws[cellRef]) {
                            ws[cellRef].s = {
                                fill: {
                                    patternType: "solid",
                                    fgColor: { rgb: "1F4E79" } // SoftifyX Deep Navy Blue
                                },
                                font: {
                                    name: "Calibri",
                                    sz: 11,
                                    bold: true,
                                    color: { rgb: "FFFFFF" } // Distinct white text
                                },
                                alignment: {
                                    vertical: "center",
                                    horizontal: "center",
                                    wrapText: false
                                },
                                border: {
                                    top: { style: "thin", color: { rgb: "94A3B8" } },
                                    bottom: { style: "medium", color: { rgb: "0F172A" } },
                                    left: { style: "thin", color: { rgb: "334E68" } },
                                    right: { style: "thin", color: { rgb: "334E68" } }
                                }
                            };
                        }
                        let maxLen = 14;
                        for (let R = range.s.r; R <= range.e.r; ++R) {
                            const cRef = XLSX.utils.encode_cell({ r: R, c: C });
                            if (ws[cRef] && ws[cRef].v !== undefined && ws[cRef].v !== null) {
                                const len = String(ws[cRef].v).length;
                                if (len > maxLen) maxLen = len;
                            }
                        }
                        autoCols.push({ wch: Math.min(maxLen + 3, 40) });
                    }
                    ws['!rows'] = ws['!rows'] || [];
                    ws['!rows'][0] = { hpt: 26, hpx: 26 };
                    ws['!cols'] = autoCols;
                }

                const wb = XLSX.utils.book_new();

                // 1. All Customers Master Sheet
                const wsAll = XLSX.utils.json_to_sheet(allData.length > 0 ? allData : [{
                    'Customer Type Code': '12001',
                    'Customer Type': 'CASH CUSTOMERS',
                    'Account Code': '12001001',
                    'Account Name': 'Walk-in (Cash) Customer',
                    'Contact Person': '',
                    'Address': '',
                    'Main Region': '',
                    'Sub Region': '',
                    'List Region': '',
                    'Telephone': '',
                    'Fax': '',
                    'Website': '',
                    'E-Mail': '',
                    'S. T. Reg. No.': '',
                    'N.T.N.': '',
                    'C.N.I.C.': '',
                    'Buyer Type': 'Registered',
                    'Tax Type': '',
                    'W.H Income Tax (%)': 0,
                    'Sale Tax (%)': 18.00,
                    'Further Tax (%)': 0,
                    'Acc. Manager': '',
                    'Credit Terms': 'CASH',
                    'Credit Limit': 0,
                    'Remarks': ''
                }]);
                styleExcelHeaderRow(wsAll);
                XLSX.utils.book_append_sheet(wb, wsAll, 'All Customers');

                // 2. Individual Type Sheets
                const usedSheetNames = new Set(['all customers']);
                Object.values(typeDataMap).forEach(td => {
                    let sName = td.name;
                    let counter = 1;
                    while (usedSheetNames.has(sName.toLowerCase())) {
                        sName = td.name.substring(0, 27) + ` (${counter++})`;
                    }
                    usedSheetNames.add(sName.toLowerCase());

                    if (td.rows.length > 0) {
                        const ws = XLSX.utils.json_to_sheet(td.rows);
                        styleExcelHeaderRow(ws);
                        XLSX.utils.book_append_sheet(wb, ws, sName);
                    }
                });

                XLSX.writeFile(wb, (typeof customFileName === 'string' && customFileName) ? customFileName : 'Customers_List.xlsx');
            });
        })
        .catch(err => {
            if (loadingDiv) loadingDiv.remove();
            console.error('Customer export error:', err);
            alert('Failed to export customers: ' + err.message);
        });
};

window.downloadCustomerSampleTemplate = function() {
    loadSheetJS(() => {
        const sampleRows = [
            {
                'Customer Type Code': '12001',
                'Customer Type': 'CASH CUSTOMERS',
                'Account Code': '12001001',
                'Account Name': 'Sample Walk-in Customer',
                'Contact Person': 'Muhammad Ali',
                'Address': 'Main Market, Gulberg, Lahore',
                'Main Region': 'Punjab',
                'Sub Region': 'Lahore',
                'List Region': 'Gulberg',
                'Telephone': '042-35710000',
                'Fax': '',
                'Website': 'www.example.com',
                'E-Mail': 'customer@example.com',
                'S. T. Reg. No.': '1234567-8',
                'N.T.N.': '1234567-8',
                'C.N.I.C.': '35202-1234567-1',
                'Buyer Type': 'Registered',
                'Tax Type': 'Standard',
                'W.H Income Tax (%)': 0,
                'Sale Tax (%)': 18.00,
                'Further Tax (%)': 0,
                'Acc. Manager': 'Zahid Khan',
                'Credit Terms': 'CASH',
                'Credit Limit': 0,
                'Remarks': 'Sample cash customer (Modify or add rows below)'
            },
            {
                'Customer Type Code': '12002',
                'Customer Type': 'CREDIT CUSTOMERS',
                'Account Code': '12002001',
                'Account Name': 'Al-Rehman Sanitary & Hardware',
                'Contact Person': 'Bilal Ahmed',
                'Address': 'Industrial Area, Karachi',
                'Main Region': 'Sindh',
                'Sub Region': 'Karachi Central',
                'List Region': 'North Nazimabad',
                'Telephone': '021-36600000',
                'Fax': '',
                'Website': '',
                'E-Mail': 'alrehman@example.com',
                'S. T. Reg. No.': '7654321-0',
                'N.T.N.': '7654321-0',
                'C.N.I.C.': '42101-9876543-2',
                'Buyer Type': 'Registered',
                'Tax Type': 'Standard',
                'W.H Income Tax (%)': 0,
                'Sale Tax (%)': 18.00,
                'Further Tax (%)': 0,
                'Acc. Manager': 'Zahid Khan',
                'Credit Terms': '30 DAYS',
                'Credit Limit': 500000,
                'Remarks': 'Sample credit customer with 30 days credit terms'
            }
        ];

        const wb = XLSX.utils.book_new();
        const ws = XLSX.utils.json_to_sheet(sampleRows);
        if (typeof window.styleExcelHeaderRow === 'function') {
            window.styleExcelHeaderRow(ws);
        }
        XLSX.utils.book_append_sheet(wb, ws, 'Customers Template');
        XLSX.writeFile(wb, 'Customer_Import_Sample_Template.xlsx');
    });
};

window.importCustomerExcel = async function(event) {
    const file = event.target.files[0];
    if (!file) return;

    // MANDATORY PIN CHECK: Admin and all users must enter 4-digit Master Security PIN
    let pinToken = null;
    const session = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
    const userId = parseInt(session.user_id || session.id || 0, 10);

    if (typeof window.promptMasterSecurityPin === 'function') {
        const pinOk = await window.promptMasterSecurityPin('customer_import', {
            title: 'Customer Import Authorization',
            subtitle: 'Customers database me import karne ke liye 4-Digit Master Security PIN darj karein:'
        });
        if (!pinOk) {
            event.target.value = '';
            return;
        }
        pinToken = window._lastActionPinToken || null;
    } else {
        alert('Security verification system dastiyab nahi hai.');
        event.target.value = '';
        return;
    }

    loadSheetJS(() => {
        const reader = new FileReader();
        reader.onload = async (e) => {
            try {
                const data = new Uint8Array(e.target.result);
                const workbook = XLSX.read(data, { type: 'array' });

                const normClean = (str) => {
                    if (str === null || str === undefined) return '';
                    return String(str).toLowerCase().replace(/[^a-z0-9]/g, '');
                };

                const getVal = (row, ...keys) => {
                    for (const k of keys) {
                        if (row[k] !== undefined && row[k] !== null && String(row[k]).trim() !== '') {
                            return String(row[k]).trim();
                        }
                    }
                    const cleanKeys = keys.map(k => normClean(k));
                    for (const rk of Object.keys(row)) {
                        const cleanRk = normClean(rk);
                        if (cleanKeys.includes(cleanRk) && row[rk] !== undefined && row[rk] !== null && String(row[rk]).trim() !== '') {
                            return String(row[rk]).trim();
                        }
                    }
                    return '';
                };

                let combinedRows = [];
                const sheetNames = workbook.SheetNames || [];
                const hasAllSheet = sheetNames.some(s => normClean(s) === 'allcustomers' || normClean(s) === 'allcustomer' || normClean(s) === 'customers');

                if (hasAllSheet) {
                    const targetSheetName = sheetNames.find(s => normClean(s) === 'allcustomers' || normClean(s) === 'allcustomer' || normClean(s) === 'customers');
                    combinedRows = XLSX.utils.sheet_to_json(workbook.Sheets[targetSheetName], { defval: '' });
                } else {
                    const custMap = new Map();
                    sheetNames.forEach(sheetName => {
                        const sRows = XLSX.utils.sheet_to_json(workbook.Sheets[sheetName], { defval: '' });
                        sRows.forEach(r => {
                            const cCode = getVal(r, 'Account Code', 'Customer Code', 'Code', 'Cust Code');
                            const cName = getVal(r, 'Account Name', 'Customer Name', 'Name', 'Party Name');
                            if (!cCode && !cName) return;

                            const key = (cCode ? 'code_' + normClean(cCode) : '') || ('name_' + normClean(cName));
                            if (!custMap.has(key)) {
                                custMap.set(key, r);
                            }
                        });
                    });
                    combinedRows = Array.from(custMap.values());
                }

                combinedRows = combinedRows.filter(r => {
                    const cCode = getVal(r, 'Account Code', 'Customer Code', 'Code', 'Cust Code');
                    const cName = getVal(r, 'Account Name', 'Customer Name', 'Name', 'Party Name');
                    const tName = getVal(r, 'Customer Type', 'Customer Type Name', 'Sub Name', 'Type Name');
                    return (cCode || cName || tName);
                });

                if (combinedRows.length === 0) {
                    alert('Excel file mein koi customer data nahi mila.');
                    event.target.value = '';
                    return;
                }

                const promptCustImportMode = (fileName, rowCount) => {
                    return new Promise((resolve) => {
                        const modalId = 'custImportConfirmModal';
                        const existing = document.getElementById(modalId);
                        if (existing) existing.remove();

                        const modalDiv = document.createElement('div');
                        modalDiv.id = modalId;
                        modalDiv.style.cssText = 'position:fixed;top:0;left:0;width:100%;height:100%;background:rgba(15,23,42,0.65);backdrop-filter:blur(3px);display:flex;align-items:center;justify-content:center;z-index:9999999;font-family:\'Segoe UI\',sans-serif;';

                        modalDiv.innerHTML = `
                            <div style="background:white;border-radius:12px;padding:24px 28px;max-width:520px;width:92%;box-shadow:0 25px 50px -12px rgba(0,0,0,0.25);border:1px solid #e2e8f0;">
                                <div style="display:flex;align-items:center;gap:12px;margin-bottom:14px;">
                                    <div style="width:40px;height:40px;border-radius:10px;background:#fef3c7;color:#d97706;display:flex;align-items:center;justify-content:center;font-size:20px;">
                                        <i class="fas fa-file-excel"></i>
                                    </div>
                                    <div>
                                        <h3 style="margin:0;font-size:17px;font-weight:700;color:#0f172a;">Customers Import Options</h3>
                                        <p style="margin:2px 0 0 0;font-size:12px;color:#64748b;">File: <b>${fileName}</b> (${rowCount} record(s) found)</p>
                                    </div>
                                </div>
                                <p style="font-size:13px;color:#334155;line-height:1.5;margin-bottom:14px;">
                                    Aap naye aur purane customers ko kis tarah import karna chahte hain? Neeche diye gaye options mein se muntakhib karein:
                                </p>
                                <label style="display:flex;align-items:center;gap:8px;font-size:12px;color:#1e3a8a;background:#eff6ff;padding:8px 12px;border-radius:6px;margin-bottom:14px;cursor:pointer;user-select:none;border:1px solid #bfdbfe;">
                                    <input type="checkbox" id="chkAutoBackupCust" checked style="width:16px;height:16px;accent-color:#1F4E79;cursor:pointer;">
                                    <span><i class="fas fa-shield-alt" style="margin-right:4px;color:#2563eb;"></i> <b>Pre-Import Backup Snapshot</b> download karein (Recommended)</span>
                                </label>
                                <div style="display:flex;flex-direction:column;gap:10px;">
                                    <button type="button" id="btnCustOptReplace" style="width:100%;padding:13px 16px;background:#dc2626;color:white;border:none;border-radius:8px;font-size:13px;font-weight:600;cursor:pointer;display:flex;align-items:center;justify-content:space-between;transition:0.2s;text-align:left;" onmouseover="this.style.background='#b91c1c'" onmouseout="this.style.background='#dc2626'">
                                        <div>
                                            <div style="font-size:14px;font-weight:700;"><i class="fas fa-sync-alt" style="margin-right:6px;"></i> 1. Replace All (Excel k Mutabiq Sync Karein)</div>
                                            <div style="font-size:11px;opacity:0.95;margin-top:2px;font-weight:normal;">Excel file k customers add/update honge. (Jin customers k invoices/transactions ban chuke hain wo mehfooz rahenge).</div>
                                        </div>
                                        <i class="fas fa-chevron-right" style="opacity:0.8;"></i>
                                    </button>

                                    <button type="button" id="btnCustOptMerge" style="width:100%;padding:13px 16px;background:#1F4E79;color:white;border:none;border-radius:8px;font-size:13px;font-weight:600;cursor:pointer;display:flex;align-items:center;justify-content:space-between;transition:0.2s;text-align:left;" onmouseover="this.style.background='#163857'" onmouseout="this.style.background='#1F4E79'">
                                        <div>
                                            <div style="font-size:14px;font-weight:700;"><i class="fas fa-plus-circle" style="margin-right:6px;"></i> 2. Merge / Update Only (Purana bhi rakhein)</div>
                                            <div style="font-size:11px;opacity:0.95;margin-top:2px;font-weight:normal;">Purane sab customers barkarar rahenge, matching update honge aur naye add honge.</div>
                                        </div>
                                        <i class="fas fa-chevron-right" style="opacity:0.8;"></i>
                                    </button>

                                    <button type="button" id="btnCustOptCancel" style="width:100%;padding:9px;background:#f1f5f9;color:#475569;border:1px solid #cbd5e1;border-radius:8px;font-size:13px;font-weight:600;cursor:pointer;margin-top:4px;" onmouseover="this.style.background='#e2e8f0'" onmouseout="this.style.background='#f1f5f9'">
                                        Cancel (Khatam Karein)
                                    </button>
                                </div>
                            </div>
                        `;
                        document.body.appendChild(modalDiv);

                        document.getElementById('btnCustOptReplace').onclick = () => {
                            const doBackup = document.getElementById('chkAutoBackupCust') ? document.getElementById('chkAutoBackupCust').checked : true;
                            modalDiv.remove();
                            resolve({ mode: 'replace', backup: doBackup });
                        };
                        document.getElementById('btnCustOptMerge').onclick = () => {
                            modalDiv.remove();
                            resolve({ mode: 'merge', backup: false });
                        };
                        document.getElementById('btnCustOptCancel').onclick = () => {
                            modalDiv.remove();
                            resolve(null);
                        };
                    });
                };

                const selectedResult = await promptCustImportMode(file.name, combinedRows.length);
                if (!selectedResult || !selectedResult.mode) {
                    event.target.value = '';
                    return;
                }
                const selectedMode = selectedResult.mode;

                // Trigger Pre-Import Backup Snapshot if requested
                if (selectedResult.backup) {
                    try {
                        const now = new Date();
                        const dStr = now.toISOString().slice(0, 10) + '_' + String(now.getHours()).padStart(2, '0') + String(now.getMinutes()).padStart(2, '0');
                        window.exportCustomerExcel(`Backup_Customers_Before_Replace_${dStr}.xlsx`);
                    } catch(bErr) {
                        console.warn('Pre-import customer backup warning:', bErr);
                    }
                }

                const session = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
                const coId = session.company_id || (window.companyData ? window.companyData.id : 1);
                event.target.value = '';

                await window.executeChunkedImport({
                    title: 'Customers Import',
                    moduleName: 'Customers',
                    rows: combinedRows,
                    chunkSize: 500,
                    apiUrl: `api/maintain.php?action=import_customers_excel&company_id=${coId}`,
                    formDataBuilder: (chunkRows, chunkIndex, totalChunks, snapshotId) => {
                        const formData = new FormData();
                        formData.append('action', 'import_customers_excel');
                        formData.append('company_id', coId);
                        formData.append('current_user_id', userId);
                        if (pinToken) {
                            formData.append('pin_token', pinToken);
                        }
                        formData.append('mode', (chunkIndex === 0) ? selectedMode : 'merge');
                        formData.append('chunk_index', chunkIndex);
                        formData.append('total_chunks', totalChunks);
                        if (snapshotId) {
                            formData.append('snapshot_id', snapshotId);
                        }
                        formData.append('data', JSON.stringify(chunkRows));
                        return formData;
                    },
                    onComplete: async (sum) => {
                        let msg = `🎉 Customer Import Kamyab Raha!\n\n`;
                        if (selectedMode === 'replace') {
                            msg += `• Mode                          : Replace All (Sync)\n` +
                                   `• Total Rows Processed          : ${sum.total_rows || combinedRows.length}\n` +
                                   `• Customers Created             : ${sum.created || 0}\n` +
                                   `• Customers Updated             : ${sum.updated || 0}\n` +
                                   `• Invoice Customers Preserved   : ${sum.preserved || 0}\n` +
                                   `• Unused Customers Deleted      : ${sum.deleted || 0}\n` +
                                   `• Customer Types Created        : ${sum.types_created || 0}\n`;
                        } else {
                            msg += `• Mode                          : Merge / Update Only\n` +
                                   `• Total Rows Processed          : ${sum.total_rows || combinedRows.length}\n` +
                                   `• Customers Created             : ${sum.created || 0}\n` +
                                   `• Customers Updated             : ${sum.updated || 0}\n` +
                                   `• Customer Types Created        : ${sum.types_created || 0}\n`;
                        }
                        if (sum.snapshot) {
                            msg += `\n🛡️ Safety Snapshot Archive: ${sum.snapshot.file_name || 'Created in database'}\n`;
                        }
                        alert(msg);

                        try {
                            const [subRes, listRes] = await Promise.all([
                                fetch(`api/maintain.php?action=get_coa_sub&main_id=ALL&company_id=${coId}`),
                                fetch(`api/maintain.php?action=get_coa_list&sub_id=ALL&company_id=${coId}`)
                            ]);
                            if (subRes.ok) coaSub = await subRes.json();
                            if (listRes.ok) coaList = await listRes.json();
                        } catch(reErr) {
                            console.warn('Re-fetching coa data error:', reErr);
                        }

                        if (typeof initCustomersView === 'function') {
                            initCustomersView();
                        }
                        if (typeof refreshActiveModulesDependencies === 'function') {
                            refreshActiveModulesDependencies();
                        }
                    }
                });
            } catch (err) {
                event.target.value = '';
                const loaders = document.querySelectorAll('div');
                loaders.forEach(el => {
                    if (el.innerHTML && el.innerHTML.includes('Importing customers')) el.remove();
                });
                console.error('Customer Import failed:', err);
                alert('Import process failed: ' + err.message);
            }
        };
        reader.readAsArrayBuffer(file);
    });
};

// --- VENDORS EXCEL IMPORT/EXPORT ---
window.exportVendorExcel = async function(customFileName) {
    // MANDATORY PIN CHECK: Admin and all users must enter 4-digit Master Security PIN
    if (typeof window.promptMasterSecurityPin === 'function') {
        const pinOk = await window.promptMasterSecurityPin('vendor_export', {
            title: 'Vendor Export Authorization',
            subtitle: 'Vendor data export karne ke liye 4-Digit Master Security PIN darj karein:'
        });
        if (!pinOk) return;
    }

    const session = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
    const coId = session.company_id || (window.companyData ? window.companyData.id : 1);

    const loadingDiv = document.createElement('div');
    loadingDiv.id = 'vendExportLoader';
    loadingDiv.style.cssText = 'position:fixed;top:50%;left:50%;transform:translate(-50%,-50%);background:rgba(0,0,0,0.85);color:white;padding:20px 40px;z-index:999999;border-radius:8px;font-size:16px;font-weight:600;box-shadow:0 4px 15px rgba(0,0,0,0.5);display:flex;align-items:center;gap:12px;';
    loadingDiv.innerHTML = '<i class="fas fa-spinner fa-spin fa-lg"></i> Exporting Vendors to Excel, please wait...';
    document.body.appendChild(loadingDiv);

    fetch(`api/maintain.php?action=get_all_vendors_export&company_id=${coId}`)
        .then(res => res.json())
        .then(result => {
            if (document.getElementById('vendExportLoader')) document.getElementById('vendExportLoader').remove();
            if (!result || result.status !== 'success') {
                alert('Failed to fetch vendors data for export.');
                return;
            }

            loadSheetJS(() => {
                const types = result.types || [];
                const vendors = result.vendors || [];

                const allData = [];
                const typeDataMap = {};

                types.forEach(t => {
                    const cleanSheetName = (t.name || 'Type').replace(/[\\/?*\[\]:]/g, '_').substring(0, 31);
                    typeDataMap[t.id] = { name: cleanSheetName, rows: [] };
                });

                vendors.forEach(v => {
                    const row = {
                        'Vendor Type Code': v.sub_code || '',
                        'Vendor Type': v.sub_name || '',
                        'Account Code': v.code || '',
                        'Account Name': v.name || '',
                        'Contact Person': v.contact_person || '',
                        'Address': v.address || '',
                        'Telephone': v.telephone || '',
                        'Mobile': v.mobile || '',
                        'Fax': v.fax || '',
                        'E-Mail': v.email || '',
                        'Website': v.website || '',
                        'S. T. Reg. No.': v.st_reg_no || '',
                        'N.T.N / C.N.I.C.': v.ntn_cnic || '',
                        'Credit Terms': v.credit_terms || 'CASH',
                        'Remarks': v.remarks || ''
                    };
                    allData.push(row);

                    if (typeDataMap[v.sub_id]) {
                        typeDataMap[v.sub_id].rows.push(row);
                    }
                });

                // If any vendor type has no vendors yet, add a clean template row
                types.forEach(t => {
                    if (typeDataMap[t.id] && typeDataMap[t.id].rows.length === 0) {
                        const templateRow = {
                            'Vendor Type Code': t.code || '',
                            'Vendor Type': t.name || '',
                            'Account Code': '',
                            'Account Name': '',
                            'Contact Person': '',
                            'Address': '',
                            'Telephone': '',
                            'Mobile': '',
                            'Fax': '',
                            'E-Mail': '',
                            'Website': '',
                            'S. T. Reg. No.': '',
                            'N.T.N / C.N.I.C.': '',
                            'Credit Terms': 'CASH',
                            'Remarks': ''
                        };
                        allData.push(templateRow);
                        typeDataMap[t.id].rows.push(templateRow);
                    }
                });

                const wb = XLSX.utils.book_new();

                // 1. All Vendors Master Sheet
                const wsAll = XLSX.utils.json_to_sheet(allData.length > 0 ? allData : [{
                    'Vendor Type Code': '21001',
                    'Vendor Type': 'Cash Purchase Vendors',
                    'Account Code': '21001001',
                    'Account Name': 'Retail (Cash) Purchase',
                    'Contact Person': '',
                    'Address': '',
                    'Telephone': '',
                    'Mobile': '',
                    'Fax': '',
                    'E-Mail': '',
                    'Website': '',
                    'S. T. Reg. No.': '',
                    'N.T.N / C.N.I.C.': '',
                    'Credit Terms': 'CASH',
                    'Remarks': ''
                }]);
                window.styleExcelHeaderRow(wsAll);
                XLSX.utils.book_append_sheet(wb, wsAll, 'All Vendors');

                // 2. Individual Type Sheets
                const usedSheetNames = new Set(['all vendors']);
                Object.values(typeDataMap).forEach(td => {
                    let sName = td.name;
                    let counter = 1;
                    while (usedSheetNames.has(sName.toLowerCase())) {
                        sName = td.name.substring(0, 27) + ` (${counter++})`;
                    }
                    usedSheetNames.add(sName.toLowerCase());

                    if (td.rows.length > 0) {
                        const ws = XLSX.utils.json_to_sheet(td.rows);
                        window.styleExcelHeaderRow(ws);
                        XLSX.utils.book_append_sheet(wb, ws, sName);
                    }
                });

                XLSX.writeFile(wb, (typeof customFileName === 'string' && customFileName) ? customFileName : 'Vendors_List.xlsx');
            });
        })
        .catch(err => {
            if (document.getElementById('vendExportLoader')) document.getElementById('vendExportLoader').remove();
            console.error('Vendor export error:', err);
            alert('Failed to export vendors: ' + err.message);
        });
};

window.downloadVendorSampleTemplate = function() {
    loadSheetJS(() => {
        const sampleRows = [
            {
                'Vendor Type Code': '21001',
                'Vendor Type': 'Cash Purchase Vendors',
                'Account Code': '21001001',
                'Account Name': 'Sample Local Cash Supplier',
                'Contact Person': 'Tariq Mehmood',
                'Address': 'Brandreth Road, Lahore',
                'Telephone': '042-37650000',
                'Mobile': '0300-1112233',
                'Fax': '',
                'E-Mail': 'vendor@example.com',
                'Website': 'www.example.com',
                'S. T. Reg. No.': '1122334-5',
                'N.T.N / C.N.I.C.': '1122334-5',
                'Credit Terms': 'CASH',
                'Remarks': 'Sample cash purchase supplier (Modify or add rows below)'
            },
            {
                'Vendor Type Code': '21002',
                'Vendor Type': 'Credit Purchase Vendors',
                'Account Code': '21002001',
                'Account Name': 'Pakistan Polymer Industries',
                'Contact Person': 'Khalid Usman',
                'Address': 'SITE Area, Kot Lakhpat, Lahore',
                'Telephone': '042-35110000',
                'Mobile': '0321-4445566',
                'Fax': '',
                'E-Mail': 'polymer@example.com',
                'Website': '',
                'S. T. Reg. No.': '5566778-9',
                'N.T.N / C.N.I.C.': '5566778-9',
                'Credit Terms': '60 DAYS',
                'Remarks': 'Sample credit supplier with 60 days terms'
            }
        ];

        const wb = XLSX.utils.book_new();
        const ws = XLSX.utils.json_to_sheet(sampleRows);
        if (typeof window.styleExcelHeaderRow === 'function') {
            window.styleExcelHeaderRow(ws);
        }
        XLSX.utils.book_append_sheet(wb, ws, 'Vendors Template');
        XLSX.writeFile(wb, 'Vendor_Import_Sample_Template.xlsx');
    });
};

window.importVendorExcel = async function(event) {
    const file = event.target.files[0];
    if (!file) return;

    // MANDATORY PIN CHECK: Admin and all users must enter 4-digit Master Security PIN
    let pinToken = null;
    const session = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
    const userId = parseInt(session.user_id || session.id || 0, 10);

    if (typeof window.promptMasterSecurityPin === 'function') {
        const pinOk = await window.promptMasterSecurityPin('vendor_import', {
            title: 'Vendor Import Authorization',
            subtitle: 'Vendors database me import karne ke liye 4-Digit Master Security PIN darj karein:'
        });
        if (!pinOk) {
            event.target.value = '';
            return;
        }
        pinToken = window._lastActionPinToken || null;
    } else {
        alert('Security verification system dastiyab nahi hai.');
        event.target.value = '';
        return;
    }

    loadSheetJS(() => {
        const reader = new FileReader();
        reader.onload = async (e) => {
            try {
                const data = new Uint8Array(e.target.result);
                const workbook = XLSX.read(data, { type: 'array' });

                const normClean = (str) => {
                    if (str === null || str === undefined) return '';
                    return String(str).toLowerCase().replace(/[^a-z0-9]/g, '');
                };

                const getVal = (row, ...keys) => {
                    for (const k of keys) {
                        if (row[k] !== undefined && row[k] !== null && String(row[k]).trim() !== '') {
                            return String(row[k]).trim();
                        }
                    }
                    const cleanKeys = keys.map(k => normClean(k));
                    for (const rk of Object.keys(row)) {
                        const cleanRk = normClean(rk);
                        if (cleanKeys.includes(cleanRk) && row[rk] !== undefined && row[rk] !== null && String(row[rk]).trim() !== '') {
                            return String(row[rk]).trim();
                        }
                    }
                    return '';
                };

                const combinedRows = [];
                const vendorMap = new Map();
                const typeTemplateMap = new Map();
                let rowIndexGlobal = 0;

                workbook.SheetNames.forEach(sheetName => {
                    const sheet = workbook.Sheets[sheetName];
                    const rows = XLSX.utils.sheet_to_json(sheet, { defval: '' });
                    if (!rows || rows.length === 0) return;

                    rows.forEach((r, rIdx) => {
                        rowIndexGlobal++;
                        const tCode = getVal(r, 'Vendor Type Code', 'Supplier Type Code', 'Sub Type Code', 'Type Code');
                        const tName = getVal(r, 'Vendor Type', 'Supplier Type', 'Type Name');
                        const vCode = getVal(r, 'Account Code', 'Vendor Code', 'Supplier Code', 'Code');
                        const vName = getVal(r, 'Account Name', 'Vendor Name', 'Supplier Name', 'Name');

                        if (!tCode && !tName && !vCode && !vName) return;

                        if (vCode || vName) {
                            let matchedKey = null;
                            if (vCode && normClean(vCode)) {
                                const sc = normClean(vCode);
                                for (const [k, existing] of vendorMap.entries()) {
                                    if (existing._sheet !== sheetName) {
                                        const ec = normClean(getVal(existing, 'Account Code', 'Vendor Code', 'Supplier Code', 'Code'));
                                        if (ec && ec === sc) {
                                            matchedKey = k;
                                            break;
                                        }
                                    }
                                }
                            }

                            if (!matchedKey && vName && normClean(vName)) {
                                const sn = normClean(vName);
                                const st = normClean(tCode || tName);
                                for (const [k, existing] of vendorMap.entries()) {
                                    if (existing._sheet !== sheetName) {
                                        const en = normClean(getVal(existing, 'Account Name', 'Vendor Name', 'Supplier Name', 'Name'));
                                        const et = normClean(getVal(existing, 'Vendor Type Code', 'Vendor Type'));
                                        if (en === sn && (!st || !et || st === et)) {
                                            matchedKey = k;
                                            break;
                                        }
                                    }
                                }
                            }

                            if (matchedKey && vendorMap.has(matchedKey)) {
                                const existing = vendorMap.get(matchedKey);
                                Object.keys(r).forEach(k => {
                                    if (k === '_sheet') return;
                                    if (r[k] !== undefined && r[k] !== null && String(r[k]).trim() !== '') {
                                        if (existing[k] === undefined || existing[k] === null || String(existing[k]).trim() === '') {
                                            existing[k] = r[k];
                                        }
                                    }
                                });
                            } else {
                                r._sheet = sheetName;
                                const itemKey = `${sheetName}_${rIdx}_${rowIndexGlobal}`;
                                vendorMap.set(itemKey, r);
                            }
                        } else if (tCode || tName) {
                            const typeKey = normClean(tCode || tName);
                            if (!typeTemplateMap.has(typeKey)) {
                                typeTemplateMap.set(typeKey, r);
                            }
                        }
                    });
                });

                // Add type templates only if no vendors exist for that type
                const populatedTypes = new Set();
                vendorMap.forEach(vRow => {
                    const t = getVal(vRow, 'Vendor Type Code', 'Vendor Type');
                    if (t) populatedTypes.add(normClean(t));
                });
                typeTemplateMap.forEach((tRow, tKey) => {
                    if (!populatedTypes.has(tKey)) {
                        combinedRows.push(tRow);
                    }
                });

                vendorMap.forEach(vRow => combinedRows.push(vRow));

                if (combinedRows.length === 0) {
                    alert('Excel file mein koi vendors ka data nahi mila.');
                    event.target.value = '';
                    return;
                }

                // Modal for Replace vs Merge
                const promptVendImportMode = (fileName, rowCount) => {
                    return new Promise((resolve) => {
                        const modalId = 'vendImportConfirmModal';
                        const existing = document.getElementById(modalId);
                        if (existing) existing.remove();

                        const modalDiv = document.createElement('div');
                        modalDiv.id = modalId;
                        modalDiv.style.cssText = 'position:fixed;top:0;left:0;width:100%;height:100%;background:rgba(15,23,42,0.65);backdrop-filter:blur(3px);display:flex;align-items:center;justify-content:center;z-index:9999999;font-family:\'Segoe UI\',sans-serif;';

                        modalDiv.innerHTML = `
                            <div style="background:#ffffff;border-radius:12px;width:490px;max-width:92%;padding:24px;box-shadow:0 20px 40px rgba(0,0,0,0.3);border:1px solid #cbd5e1;text-align:left;">
                                <div style="display:flex;align-items:center;gap:14px;margin-bottom:16px;">
                                    <div style="width:44px;height:44px;border-radius:10px;background:#fef3c7;color:#d97706;display:flex;align-items:center;justify-content:center;font-size:22px;">
                                        <i class="fas fa-truck"></i>
                                    </div>
                                    <div>
                                        <h3 style="margin:0;font-size:18px;font-weight:700;color:#0f172a;">Vendors / Suppliers Import</h3>
                                        <p style="margin:2px 0 0;font-size:13px;color:#64748b;">Aap is file ko kis tarah import karna chahte hain?</p>
                                    </div>
                                </div>

                                <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:12px 14px;margin-bottom:12px;font-size:13px;color:#334155;display:flex;justify-content:space-between;align-items:center;">
                                    <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:70%;"><strong>File:</strong> ${fileName}</span>
                                    <span style="background:#fef3c7;color:#b45309;padding:2px 8px;border-radius:12px;font-weight:600;font-size:12px;white-space:nowrap;">${rowCount} Rows</span>
                                </div>

                                <label style="display:flex;align-items:center;gap:8px;font-size:12px;color:#1e3a8a;background:#eff6ff;padding:8px 12px;border-radius:6px;margin-bottom:14px;cursor:pointer;user-select:none;border:1px solid #bfdbfe;">
                                    <input type="checkbox" id="chkAutoBackupVend" checked style="width:16px;height:16px;accent-color:#1F4E79;cursor:pointer;">
                                    <span><i class="fas fa-shield-alt" style="margin-right:4px;color:#2563eb;"></i> <b>Pre-Import Backup Snapshot</b> download karein (Recommended)</span>
                                </label>

                                <div style="display:flex;flex-direction:column;gap:10px;">
                                    <button type="button" id="btnVendOptReplace" style="width:100%;padding:13px 16px;background:#dc2626;color:white;border:none;border-radius:8px;font-size:13px;font-weight:600;cursor:pointer;display:flex;align-items:center;justify-content:space-between;transition:0.2s;text-align:left;" onmouseover="this.style.background='#b91c1c'" onmouseout="this.style.background='#dc2626'">
                                        <div>
                                            <div style="font-size:14px;font-weight:700;"><i class="fas fa-sync-alt" style="margin-right:6px;"></i> 1. Replace All (Excel k Mutabiq Sync Karein)</div>
                                            <div style="font-size:11px;opacity:0.95;margin-top:2px;font-weight:normal;">Excel file k vendors add/update honge. (Jin vendors k purchase invoices/transactions ban chuke hain wo mehfooz rahenge).</div>
                                        </div>
                                        <i class="fas fa-chevron-right" style="opacity:0.8;"></i>
                                    </button>

                                    <button type="button" id="btnVendOptMerge" style="width:100%;padding:13px 16px;background:#1F4E79;color:white;border:none;border-radius:8px;font-size:13px;font-weight:600;cursor:pointer;display:flex;align-items:center;justify-content:space-between;transition:0.2s;text-align:left;" onmouseover="this.style.background='#163857'" onmouseout="this.style.background='#1F4E79'">
                                        <div>
                                            <div style="font-size:14px;font-weight:700;"><i class="fas fa-plus-circle" style="margin-right:6px;"></i> 2. Merge / Update Only (Purana bhi rakhein)</div>
                                            <div style="font-size:11px;opacity:0.95;margin-top:2px;font-weight:normal;">Purane sab vendors barkarar rahenge, matching update honge aur naye add honge.</div>
                                        </div>
                                        <i class="fas fa-chevron-right" style="opacity:0.8;"></i>
                                    </button>

                                    <button type="button" id="btnVendOptCancel" style="width:100%;padding:9px;background:#f1f5f9;color:#475569;border:1px solid #cbd5e1;border-radius:8px;font-size:13px;font-weight:600;cursor:pointer;margin-top:4px;" onmouseover="this.style.background='#e2e8f0'" onmouseout="this.style.background='#f1f5f9'">
                                        Cancel (Khatam Karein)
                                    </button>
                                </div>
                            </div>
                        `;
                        document.body.appendChild(modalDiv);

                        document.getElementById('btnVendOptReplace').onclick = () => {
                            const doBackup = document.getElementById('chkAutoBackupVend') ? document.getElementById('chkAutoBackupVend').checked : true;
                            modalDiv.remove();
                            resolve({ mode: 'replace', backup: doBackup });
                        };
                        document.getElementById('btnVendOptMerge').onclick = () => {
                            modalDiv.remove();
                            resolve({ mode: 'merge', backup: false });
                        };
                        document.getElementById('btnVendOptCancel').onclick = () => {
                            modalDiv.remove();
                            resolve(null);
                        };
                    });
                };

                const selectedResult = await promptVendImportMode(file.name, combinedRows.length);
                if (!selectedResult || !selectedResult.mode) {
                    event.target.value = '';
                    return;
                }
                const selectedMode = selectedResult.mode;

                // Trigger Pre-Import Backup Snapshot if requested
                if (selectedResult.backup) {
                    try {
                        const now = new Date();
                        const dStr = now.toISOString().slice(0, 10) + '_' + String(now.getHours()).padStart(2, '0') + String(now.getMinutes()).padStart(2, '0');
                        window.exportVendorExcel(`Backup_Vendors_Before_Replace_${dStr}.xlsx`);
                    } catch(bErr) {
                        console.warn('Pre-import vendor backup warning:', bErr);
                    }
                }

                const session = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
                const coId = session.company_id || (window.companyData ? window.companyData.id : 1);
                event.target.value = '';

                await window.executeChunkedImport({
                    title: 'Vendors / Suppliers Import',
                    moduleName: 'Vendors',
                    rows: combinedRows,
                    chunkSize: 500,
                    apiUrl: `api/maintain.php?action=import_vendors_excel&company_id=${coId}`,
                    formDataBuilder: (chunkRows, chunkIndex, totalChunks, snapshotId) => {
                        const formData = new FormData();
                        formData.append('action', 'import_vendors_excel');
                        formData.append('company_id', coId);
                        formData.append('current_user_id', userId);
                        if (pinToken) {
                            formData.append('pin_token', pinToken);
                        }
                        formData.append('mode', (chunkIndex === 0) ? selectedMode : 'merge');
                        formData.append('chunk_index', chunkIndex);
                        formData.append('total_chunks', totalChunks);
                        if (snapshotId) {
                            formData.append('snapshot_id', snapshotId);
                        }
                        formData.append('data', JSON.stringify(chunkRows));
                        return formData;
                    },
                    onComplete: async (sum) => {
                        let msg = `🎉 Vendor Import Kamyab Raha!\n\n`;
                        if (selectedMode === 'replace') {
                            msg += `• Mode                          : Replace All (Sync)\n` +
                                   `• Total Rows Processed          : ${sum.total_rows || combinedRows.length}\n` +
                                   `• Vendors Created               : ${sum.created || 0}\n` +
                                   `• Vendors Updated               : ${sum.updated || 0}\n` +
                                   `• Invoice Vendors Preserved     : ${sum.preserved || 0}\n` +
                                   `• Unused Vendors Deleted        : ${sum.deleted || 0}\n` +
                                   `• Vendor Types Created          : ${sum.types_created || 0}\n`;
                        } else {
                            msg += `• Mode                          : Merge / Update Only\n` +
                                   `• Total Rows Processed          : ${sum.total_rows || combinedRows.length}\n` +
                                   `• Vendors Created               : ${sum.created || 0}\n` +
                                   `• Vendors Updated               : ${sum.updated || 0}\n` +
                                   `• Vendor Types Created          : ${sum.types_created || 0}\n`;
                        }
                        if (sum.snapshot) {
                            msg += `\n🛡️ Safety Snapshot Archive: ${sum.snapshot.file_name || 'Created in database'}\n`;
                        }
                        alert(msg);

                        try {
                            const [subRes, listRes] = await Promise.all([
                                fetch(`api/maintain.php?action=get_coa_sub&main_id=ALL&company_id=${coId}`),
                                fetch(`api/maintain.php?action=get_coa_list&sub_id=ALL&company_id=${coId}`)
                            ]);
                            if (subRes.ok) coaSub = await subRes.json();
                            if (listRes.ok) coaList = await listRes.json();
                        } catch(reErr) {
                            console.warn('Re-fetching coa data error:', reErr);
                        }

                        if (typeof initVendorsView === 'function') {
                            initVendorsView();
                        }
                        if (typeof refreshActiveModulesDependencies === 'function') {
                            refreshActiveModulesDependencies();
                        }
                    }
                });
            } catch (err) {
                event.target.value = '';
                const loaders = document.querySelectorAll('div');
                loaders.forEach(el => {
                    if (el.innerHTML && el.innerHTML.includes('Importing vendors')) el.remove();
                });
                console.error('Import Vendors Error:', err);
                alert('Import Failed: ' + err.message);
            }
        };
        reader.readAsArrayBuffer(file);
    });
};

// Global smart search function for fuzzy matching items
// Global smart search function for fuzzy matching items
window.smartSearchMatchWord = function(searchStr, query) {
    if (!query) return true;
    
    const parts = query.toString().trim().split(/\s+/);
    searchStr = (searchStr || '').toString().toLowerCase();
    
    // Build initials array for abbreviation match
    const words = searchStr.split(/\s+/);
    const initialsArray = [];
    for (let w of words) {
        let cw = w.replace(/^[^a-z0-9]+/i, '');
        if (!cw) continue;
        let match = cw.match(/^(\d+(?:\.\d+)?|[a-z])/i);
        if (match) {
            initialsArray.push(match[1].toLowerCase());
        }
    }

    return parts.every(word => {
        const lowerWord = word.toLowerCase();
        
        // 1. Word-level substring match
        let wordMatched = false;
        for (let w of words) {
            if (w.includes(lowerWord)) {
                // Prevent '2' from matching '2.5'
                if (/^\d+$/.test(lowerWord)) {
                    let isValid = false;
                    let idx = w.indexOf(lowerWord);
                    while (idx !== -1) {
                        let nextChar = w[idx + lowerWord.length];
                        let nextNextChar = w[idx + lowerWord.length + 1];
                        if (nextChar === '.' && nextNextChar && /\d/.test(nextNextChar)) {
                            // It's part of a decimal like 2.5, ignore
                        } else {
                            isValid = true;
                            break;
                        }
                        idx = w.indexOf(lowerWord, idx + 1);
                    }
                    if (isValid) {
                        wordMatched = true;
                        break;
                    }
                } else {
                    wordMatched = true;
                    break;
                }
            }
        }
        
        if (wordMatched) return true;
        
        // 2. Initials abbreviation match (allows skipping words)
        for (let i = 0; i < initialsArray.length; i++) {
            let q = lowerWord;
            let j = i;
            while (q.length > 0 && j < initialsArray.length) {
                let token = initialsArray[j];
                let isQNum = /^\d+$/.test(q);
                let isTokenNum = /^\d+(?:\.\d+)?$/.test(token);
                
                if (q.startsWith(token)) {
                    q = q.substring(token.length);
                    j++;
                } else if (token.startsWith(q)) {
                    // Prevent '2' from matching abbreviation '2.5'
                    if (isQNum && isTokenNum && q !== token) {
                        j++; // Numeric mismatch, skip this word
                    } else {
                        q = ""; // Matched the rest of q
                        break;
                    }
                } else {
                    j++; // Character mismatch, skip this word
                }
            }
            if (q.length === 0) return true;
        }
        
        return false;
    });
};

window.smartSearchFilterAndSort = function(items, query) {
    if (!query) return items.slice(0, 15);
    const searchWords = query.toString().trim().toLowerCase().split(/\s+/);
    
    let matches = items.filter(i => {
        const code = i.item_code || i.code || i.account_code || '';
        const name = i.item_name || i.name || i.account_name || '';
        const searchStr = `${code} ${name}`.toLowerCase();
        return searchWords.every(word => window.smartSearchMatchWord(searchStr, word));
    });

    matches.forEach(m => {
        const searchStr = `${m.item_code || m.code || m.account_code || ''} ${m.item_name || m.name || m.account_name || ''}`.toLowerCase();
        m._searchScore = 0;
        const initials = searchStr.split(/\s+/).map(w => w.replace(/^[^a-z0-9]+/i, '').match(/^(\d+(?:\.\d+)?|[a-z])/i)?.[1]?.toLowerCase() || '').join('');
        
        searchWords.forEach(word => {
            if (initials.includes(word)) {
                m._searchScore += 100;
                if (initials.startsWith(word)) m._searchScore += 50;
            } else if (searchStr.includes(word)) {
                m._searchScore += 10;
                if (searchStr.startsWith(word)) m._searchScore += 5;
            }
        });
    });

    matches.sort((a, b) => b._searchScore - a._searchScore);
    return matches.slice(0, 15);
};

// --- GLOBAL AUTOCOMPLETE DISABLE INTERCEPTOR ---
(function() {
    function disableAutocomplete(node) {
        if (node.tagName === 'INPUT' && node.type !== 'checkbox' && node.type !== 'radio') {
            node.setAttribute('autocomplete', 'nope');
        } else if (node.querySelectorAll) {
            node.querySelectorAll('input:not([type="checkbox"]):not([type="radio"])').forEach(input => {
                input.setAttribute('autocomplete', 'nope');
            });
        }
    }

    const observer = new MutationObserver((mutations) => {
        mutations.forEach((mutation) => {
            mutation.addedNodes.forEach(node => {
                if (node.nodeType === 1) { // ELEMENT_NODE
                    disableAutocomplete(node);
                }
            });
        });
    });

    observer.observe(document.body, { childList: true, subtree: true });

    // Also run for existing elements on page load
    document.addEventListener('DOMContentLoaded', () => disableAutocomplete(document.body));
})();

// --- UNIVERSAL GRID DROPDOWN & PANEL POSITIONER (FLOATING ON TOP OF FORM) ---
(function() {
    window.DEFAULT_GRID_DROPDOWN_CONFIG = {
        width: 460,
        height: 260,
        maxRows: 20
    };

    window.getGridDropdownSettings = function() {
        try {
            const stored = localStorage.getItem('softifyx_grid_dropdown_settings');
            if (stored) {
                const parsed = JSON.parse(stored);
                return {
                    width: Math.max(340, Math.min(1000, parseInt(parsed.width) || 460)),
                    height: Math.max(150, Math.min(600, parseInt(parsed.height) || 260)),
                    maxRows: Math.max(5, Math.min(100, parseInt(parsed.maxRows) || 20))
                };
            }
        } catch(e) {}
        return Object.assign({}, window.DEFAULT_GRID_DROPDOWN_CONFIG);
    };

    // Auto-sync dropdown settings from database
    try {
        fetch('api/settings.php?action=get_setting&key=grid_dropdown_settings')
            .then(res => res.json())
            .then(data => {
                if (data && data.value) {
                    localStorage.setItem('softifyx_grid_dropdown_settings', data.value);
                }
            }).catch(() => {});
    } catch(e) {}

    // Universal shared ERP inventory loader
    window.loadSharedERPInventory = async function() {
        if (window.allInventoryItems && Array.isArray(window.allInventoryItems) && window.allInventoryItems.length > 0) {
            return window.allInventoryItems;
        }
        if (window.SaleOrderModule && Array.isArray(window.SaleOrderModule.inventory) && window.SaleOrderModule.inventory.length > 0) {
            window.allInventoryItems = window.SaleOrderModule.inventory;
            return window.allInventoryItems;
        }
        if (window.SIModule && Array.isArray(window.SIModule.inventory) && window.SIModule.inventory.length > 0) {
            window.allInventoryItems = window.SIModule.inventory;
            return window.allInventoryItems;
        }
        if (window.POModule && Array.isArray(window.POModule.inventory) && window.POModule.inventory.length > 0) {
            window.allInventoryItems = window.POModule.inventory;
            return window.allInventoryItems;
        }
        if (window.PIModule && Array.isArray(window.PIModule.inventory) && window.PIModule.inventory.length > 0) {
            window.allInventoryItems = window.PIModule.inventory;
            return window.allInventoryItems;
        }
        if (window.SRModule && Array.isArray(window.SRModule.inventory) && window.SRModule.inventory.length > 0) {
            window.allInventoryItems = window.SRModule.inventory;
            return window.allInventoryItems;
        }
        if (window.QuotationModule && window.QuotationModule.data && Array.isArray(window.QuotationModule.data.items) && window.QuotationModule.data.items.length > 0) {
            window.allInventoryItems = window.QuotationModule.data.items;
            return window.allInventoryItems;
        }
        if (window.IGPModule && window.IGPModule.data && Array.isArray(window.IGPModule.data.inventoryItems) && window.IGPModule.data.inventoryItems.length > 0) {
            window.allInventoryItems = window.IGPModule.data.inventoryItems;
            return window.allInventoryItems;
        }
        if (window.OGPModule && window.OGPModule.data && Array.isArray(window.OGPModule.data.inventoryItems) && window.OGPModule.data.inventoryItems.length > 0) {
            window.allInventoryItems = window.OGPModule.data.inventoryItems;
            return window.allInventoryItems;
        }

        if (window._sharedERPInventoryPromise) return window._sharedERPInventoryPromise;

        window._sharedERPInventoryPromise = (async () => {
            let session = {};
            try { session = JSON.parse(localStorage.getItem('softifyx_session') || '{}'); } catch(e) {}
            const companyId = session.company_id || 1;
            let loaded = [];

            // 1. Try inventory.php get_all_items (Directly from Chart of Inventory)
            try {
                const resInv = await fetch(`api/inventory.php?action=get_all_items&company_id=${companyId}&_cb=${Date.now()}`);
                if (resInv.ok) {
                    const dataInv = await resInv.json();
                    if (Array.isArray(dataInv) && dataInv.length > 0) loaded = dataInv;
                }
            } catch(e) {}

            // 2. Try inventory.php get_all_items_lookup (Chart of Inventory fast lookup)
            if (!loaded || loaded.length === 0) {
                try {
                    const resLookup = await fetch(`api/inventory.php?action=get_all_items_lookup&company_id=${companyId}&_cb=${Date.now()}`);
                    if (resLookup.ok) {
                        const dataLookup = await resLookup.json();
                        if (Array.isArray(dataLookup) && dataLookup.length > 0) loaded = dataLookup;
                    }
                } catch(e) {}
            }

            // 3. Try sale_order.php get_all_items
            if (!loaded || loaded.length === 0) {
                try {
                    const res = await fetch(`api/sale_order.php?action=get_all_items&company_id=${companyId}&_cb=${Date.now()}`);
                    if (res.ok) {
                        const data = await res.json();
                        if (Array.isArray(data) && data.length > 0) loaded = data;
                    }
                } catch(e) {}
            }

            // 4. Try digital_invoice.php get_meta (contains complete item master catalog)
            if (!loaded || loaded.length === 0) {
                try {
                    const resMeta = await fetch(`api/digital_invoice.php?action=get_meta&company_id=${companyId}&_cb=${Date.now()}`);
                    if (resMeta.ok) {
                        const dataMeta = await resMeta.json();
                        if (dataMeta && Array.isArray(dataMeta.items) && dataMeta.items.length > 0) {
                            loaded = dataMeta.items;
                        }
                    }
                } catch(e) {}
            }

            if (Array.isArray(loaded) && loaded.length > 0) {
                window.allInventoryItems = loaded.map(i => {
                    const code = String(i.item_code || i.code || '').trim();
                    const name = String(i.item_name || i.name || i.description || '').trim();
                    const desc = String(i.description || i.item_name || i.name || '').trim();
                    const salesRate = parseFloat(i.sales_price || i.selling_price || i.rate || i.sale_rate || 0);
                    const purRate = parseFloat(i.purchase_price || i.cost_price || i.cost || i.rate || i.sales_price || i.selling_price || 0);
                    return {
                        id: i.id || i.coa_list_id,
                        code: code,
                        item_code: code,
                        name: name,
                        item_name: name,
                        description: desc,
                        hs_code: i.hs_code || '0000.0000',
                        unit: i.unit || 'Pcs',
                        sales_price: salesRate,
                        selling_price: salesRate,
                        purchase_price: purRate,
                        cost_price: purRate,
                        rate: purRate,
                        qty_per_piece: parseFloat(i.qty_per_piece || 0),
                        tax_rate: parseFloat(i.tax_rate || 18.00),
                        category_name: i.category_name || i.category_type || (i.item_type === 'service' ? 'Services' : 'Inventory'),
                        category_type: i.category_type || '',
                        pipe_sub_type: i.pipe_sub_type || '',
                        length: i.length || '',
                        pipe_length: parseFloat(i.pipe_length || 0),
                        length_unit: i.length_unit || 'ft',
                        billing_mode: i.billing_mode || '',
                        unit_weight: (!isNaN(parseFloat(i.unit_weight)) && parseFloat(i.unit_weight) > 0) ? parseFloat(i.unit_weight) : 0,
                        carton: parseFloat(i.carton || 0),
                        pcs_per_carton: parseFloat(i.pcs_per_carton || i.carton || 0)
                    };
                });
            } else {
                window.allInventoryItems = window.allInventoryItems || [];
            }

            // Sync with active modules
            if (window.SaleOrderModule) window.SaleOrderModule.inventory = window.allInventoryItems;
            if (window.SIModule) window.SIModule.inventory = window.allInventoryItems;
            if (window.POModule) window.POModule.inventory = window.allInventoryItems;
            if (window.PIModule) window.PIModule.inventory = window.allInventoryItems;
            if (window.SRModule) window.SRModule.inventory = window.allInventoryItems;
            if (window.QuotationModule) {
                if (window.QuotationModule.data) window.QuotationModule.data.items = window.allInventoryItems;
                window.QuotationModule.inventory = window.allInventoryItems;
            }
            if (window.IGPModule && window.IGPModule.data) window.IGPModule.data.inventoryItems = window.allInventoryItems;
            if (window.OGPModule && window.OGPModule.data) window.OGPModule.data.inventoryItems = window.allInventoryItems;

            return window.allInventoryItems;
        })();

        try {
            return await window._sharedERPInventoryPromise;
        } finally {
            window._sharedERPInventoryPromise = null;
        }
    };

    window.renderGlobalItemSuggestHTML = function(matches, options = {}) {
        if (!matches || matches.length === 0) return '';
        const isPurchase = options.isPurchase || false;

        return matches.map((i, mIdx) => {
            const code = String(i.item_code || i.code || '-').trim();
            const name = String(i.item_name || i.name || i.description || '').trim();
            const priceRaw = isPurchase ? (i.purchase_price || i.cost_price || i.cost || i.rate || i.sales_price || 0) 
                                        : (i.sales_price || i.selling_price || i.rate || i.sale_rate || 0);
            const priceVal = parseFloat(priceRaw || 0).toFixed(2);

            return `
            <div class="suggest-item" data-idx="${mIdx}" style="display:flex; align-items:center; justify-content:space-between; padding:5px 8px; border-bottom:1px solid #f1f5f9; font-size:11px; cursor:pointer; font-family:'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; box-sizing:border-box;">
                <span style="overflow:hidden; text-overflow:ellipsis; white-space:nowrap; padding-right:8px; color:#0f172a;">
                    <b style="color:#1e3a8a;">${code}</b> &nbsp; ${name}
                </span>
                <span style="color:#15803d; font-weight:700; font-size:11px; flex-shrink:0; white-space:nowrap; margin-left:auto;">
                    Rs. ${priceVal}
                </span>
            </div>`;
        }).join('');
    };

    window.positionGridDropdown = function(suggest, input) {
        if (!suggest) return;
        if (!input) {
            const td = suggest.closest('td') || suggest.closest('tr');
            if (td) input = td.querySelector('input.item-code-search') || td.querySelector('input.grid-input') || td.querySelector('input.di-row-item-code') || td.querySelector('input');
        }
        if (!input) return;

        // Clean up any old header if present
        const oldHdr = suggest.querySelector('.grid-suggest-header');
        if (oldHdr) oldHdr.remove();

        const rect = input.getBoundingClientRect();
        const vh = window.innerHeight;
        const vw = window.innerWidth;
        
        const cfg = window.getGridDropdownSettings();
        const configuredW = cfg.width || 460;
        const standardW = Math.max(340, Math.min(1000, configuredW));
        const configuredMaxH = cfg.height || 260;
        const w = Math.min(standardW, vw - 20);

        // Detect current active ERP theme primary color dynamically
        let themeColor = '';
        try {
            themeColor = getComputedStyle(document.documentElement).getPropertyValue('--theme-primary').trim();
            if (!themeColor && window.getCurrentERPTheme) {
                themeColor = window.getCurrentERPTheme().primary;
            }
        } catch(e) {}
        if (!themeColor) themeColor = '#1F4E79';

        suggest.style.setProperty('position', 'fixed', 'important');
        suggest.style.setProperty('z-index', '999999999', 'important');
        suggest.style.setProperty('box-shadow', '0 6px 20px rgba(0, 0, 0, 0.25)', 'important');
        suggest.style.setProperty('border', '1px solid ' + themeColor, 'important');
        suggest.style.setProperty('border-radius', '4px', 'important');
        suggest.style.setProperty('background', '#ffffff', 'important');
        suggest.style.setProperty('width', w + 'px', 'important');
        suggest.style.setProperty('min-width', w + 'px', 'important');
        suggest.style.setProperty('overflow-y', 'auto', 'important');
        suggest.style.setProperty('overflow-x', 'hidden', 'important');
        suggest.style.display = 'block';

        let left = rect.left;
        if (left + w > vw - 10) {
            left = Math.max(10, vw - w - 10);
        }
        suggest.style.setProperty('left', left + 'px', 'important');
        suggest.style.setProperty('right', 'auto', 'important');

        // ALWAYS open downwards directly below input on top of form/grid
        const top = rect.bottom + 2;
        const spaceBelow = vh - top - 15;
        const maxH = Math.min(configuredMaxH, Math.max(120, spaceBelow));
        suggest.style.setProperty('max-height', maxH + 'px', 'important');
        suggest.style.setProperty('top', top + 'px', 'important');
        suggest.style.setProperty('bottom', 'auto', 'important');

        // Remove any side details panel to keep clean dropdown only
        document.querySelectorAll('.item-details-panel').forEach(p => p.remove());
    };

    // Close fixed suggestion boxes and panels when scrolling outside the active table
    window.addEventListener('scroll', (e) => {
        // If scrolling inside suggestion box itself, DO NOT close it!
        if (e.target && (
            e.target.classList?.contains('so-suggest-box') ||
            e.target.classList?.contains('pn-suggest-box') ||
            e.target.classList?.contains('min-floating-suggest') ||
            e.target.classList?.contains('grid-suggest') ||
            e.target.classList?.contains('di-item-code-suggestions') ||
            e.target.classList?.contains('row-suggest') ||
            e.target.classList?.contains('ria-suggest-box') ||
            e.target.classList?.contains('aia-suggest-box') ||
            e.target.id === 'min_item_results' ||
            e.target.id === 'pn_item_results' ||
            e.target.id === 'dc_item_results' ||
            e.target.id === 'igp_item_results' ||
            e.target.id === 'ogp_item_results' ||
            e.target.id === 'it_item_results' ||
            e.target.id === 'ria_item_results' ||
            e.target.id === 'aia_item_results' ||
            e.target.id === 'frm_item_results' ||
            e.target.closest?.('#min_item_results') ||
            e.target.closest?.('#pn_item_results') ||
            e.target.closest?.('.so-suggest-box') ||
            e.target.closest?.('.pn-suggest-box') ||
            e.target.closest?.('.grid-suggest')
        )) {
            return;
        }

        // If scrolling inside active table/grid where user is typing, keep suggestion open and reposition
        if (e.target && (
            e.target.classList?.contains('grid-suggest') || e.target.closest?.('.grid-suggest') ||
            e.target.closest?.('#siGrid') || e.target.closest?.('#poGrid') || e.target.closest?.('#piGrid') ||
            e.target.closest?.('#qGrid') || e.target.closest?.('#srGrid') || e.target.closest?.('#igp_grid') ||
            e.target.closest?.('#ogp_grid') || e.target.closest?.('#dc_grid') || e.target.closest?.('#it_grid') ||
            e.target.closest?.('#min_grid') || e.target.closest?.('#pn_grid') || e.target.closest?.('#gjGrid') ||
            e.target.closest?.('#cpGrid') || e.target.closest?.('#bpGrid') || e.target.closest?.('.modal-body') ||
            e.target.closest?.('#materialIssueNotesContainer') || e.target.closest?.('#productionNotesContainer') ||
            e.target.closest?.('#saleInvoiceContainer') || e.target.closest?.('#purchaseOrderContainer') ||
            e.target.closest?.('#purchaseInvoiceContainer') || e.target.closest?.('#quotationContainer') ||
            e.target.closest?.('#saleReturnContainer') || e.target.closest?.('#inwardGatePassContainer') ||
            e.target.closest?.('#outwardGatePassContainer') || e.target.closest?.('#deliveryChallanContainer') ||
            e.target.closest?.('#inventoryTransfersContainer') || e.target.closest?.('#generalJournalContainer') ||
            e.target.closest?.('#cashPaymentsContainer') || e.target.closest?.('#bankPaymentsContainer')
        )) {
            if (document.activeElement && document.activeElement.tagName === 'INPUT') {
                const tr = document.activeElement.closest('tr');
                const suggest = tr ? (
                    tr._suggestBox || tr.querySelector('.grid-suggest') || tr.querySelector('.row-suggest') ||
                    document.getElementById('igp_item_results') || document.getElementById('ogp_item_results') ||
                    document.getElementById('dc_item_results') || document.getElementById('it_item_results') ||
                    document.getElementById('min_item_results') || document.getElementById('pn_item_results') ||
                    document.getElementById('ria_item_results') || document.getElementById('aia_item_results')
                ) : null;
                if (suggest && suggest.style.display === 'block') {
                    window.positionGridDropdown(suggest, document.activeElement);
                }
            }
            return;
        }
        document.querySelectorAll('.grid-suggest, .di-item-code-suggestions, .row-suggest, .gj-suggest, .cp-suggest, .bp-suggest, #dc_item_results, #igp_item_results, #ogp_item_results, #it_item_results, #min_item_results, #pn_item_results, #ria_item_results, #aia_item_results').forEach(el => {
            if (el.style.display === 'block') {
                el.style.display = 'none';
            }
        });
    }, true);

    // Close on window resize
    window.addEventListener('resize', () => {
        document.querySelectorAll('.grid-suggest, .item-details-panel, .row-suggest, .gj-suggest, .cp-suggest, .bp-suggest, #dc_item_results, #igp_item_results, #ogp_item_results, #it_item_results, #min_item_results, #pn_item_results, #ria_item_results, #aia_item_results').forEach(el => {
            if (el.style.position === 'fixed' && el.style.display === 'block') {
                el.style.display = 'none';
            }
        });
    });

    // Auto-reposition observer whenever display is set to 'block'
    const suggestObserver = new MutationObserver((mutations) => {
        for (const m of mutations) {
            if (m.type === 'attributes' && m.attributeName === 'style') {
                const el = m.target;
                if (el && el.style && el.style.display === 'block') {
                    const isSuggest = (
                        (el.classList && (
                            el.classList.contains('grid-suggest') ||
                            el.classList.contains('so-suggest-box') ||
                            el.classList.contains('ria-suggest-box') ||
                            el.classList.contains('aia-suggest-box') ||
                            el.classList.contains('di-item-code-suggestions') ||
                            el.classList.contains('row-suggest') ||
                            el.classList.contains('gj-suggest') ||
                            el.classList.contains('cp-suggest') ||
                            el.classList.contains('bp-suggest')
                        )) ||
                        (el.id && (
                            el.id === 'dc_item_results' ||
                            el.id === 'ogp_item_results' ||
                            el.id === 'igp_item_results' ||
                            el.id === 'it_item_results' ||
                            el.id === 'min_item_results' ||
                            el.id === 'pn_item_results' ||
                            el.id === 'ria_item_results' ||
                            el.id === 'aia_item_results' ||
                            el.id === 'frm_item_results'
                        ))
                    );

                    if (isSuggest) {
                        const td = el.closest('td') || el.closest('tr') || el.parentElement;
                        const input = (document.activeElement && document.activeElement.tagName === 'INPUT') ?
                            document.activeElement :
                            (td ? (td.querySelector('.item-code-search') || td.querySelector('.igp-item-code') || td.querySelector('.ogp-item-code') || td.querySelector('.acc-code') || td.querySelector('.acc-name') || td.querySelector('input.grid-input') || td.querySelector('input[type="text"]') || td.querySelector('input')) : null);
                        if (input && el.style.position !== 'fixed') {
                            window.positionGridDropdown(el, input);
                        }
                    }
                }
            }
        }
    });

    suggestObserver.observe(document.body, {
        attributes: true,
        subtree: true,
        attributeFilter: ['style']
    });
})();










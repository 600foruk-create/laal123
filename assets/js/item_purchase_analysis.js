window.ItemPurchaseAnalysisModule = {
    reportData: [],
    selectedIndex: -1,
    _outsideClickBound: false,

    getLocalDateStr: function() {
        const d = new Date();
        return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    },

    formatNumber: function(val) {
        const num = parseFloat(val) || 0;
        return num.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    },

    escapeHtml: function(str) {
        return String(str == null ? '' : str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;');
    },

    init: async function() {
        const self = window.ItemPurchaseAnalysisModule;
        const session = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
        const companyId = window.selectedCompanyId || session.company_id || 1;

        self.selectedIndex = -1;
        self.reportData = [];
        document.getElementById('ipa_tbody').innerHTML = '';

        // Default local dates (YYYY-MM-DD for input[type="date"])
        const today = self.getLocalDateStr();
        document.getElementById('ipa_date_from').value = today;
        document.getElementById('ipa_date_to').value = today;

        self.setupFilters();
        self.initCustomDropdowns();
        await self.loadLookups(companyId);
        self.bindEvents();
    },

    setupFilters: function() {
        const self = window.ItemPurchaseAnalysisModule;
        const toggleFilter = (chkId, inputs) => {
            const chk = document.getElementById(chkId);
            if (!chk) return;
            chk.addEventListener('change', () => {
                inputs.forEach(id => {
                    const el = document.getElementById(id);
                    if (el) {
                        el.disabled = !chk.checked;
                        if (!chk.checked && el.tagName === 'INPUT' && el.type === 'text') el.value = '';
                    }
                });
            });
        };

        toggleFilter('ipa_use_item', ['ipa_item_code', 'ipa_item_name']);
        toggleFilter('ipa_use_vendor', ['ipa_vendor_code', 'ipa_vendor_name']);
        toggleFilter('ipa_use_date', ['ipa_date_from', 'ipa_date_to']);

        const empChk = document.getElementById('ipa_use_employee');
        if (empChk) {
            empChk.addEventListener('change', function() {
                self.setDropdownDisabled('ipa_dd_employee', !this.checked);
            });
        }
    },

    initCustomDropdowns: function() {
        const self = window.ItemPurchaseAnalysisModule;
        const root = document.getElementById('ipa_root');
        if (!root) return;

        root.querySelectorAll('.ipa-dd').forEach(dd => {
            const trigger = dd.querySelector('.ipa-dd-trigger');
            const search = dd.querySelector('.ipa-dd-search');

            trigger.addEventListener('click', (e) => {
                e.stopPropagation();
                if (dd.classList.contains('disabled')) return;
                const wasOpen = dd.classList.contains('open');
                root.querySelectorAll('.ipa-dd.open').forEach(o => o.classList.remove('open'));
                if (!wasOpen) {
                    dd.classList.add('open');
                    if (search) {
                        search.value = '';
                        dd.querySelectorAll('.ipa-dd-opt').forEach(opt => opt.style.display = '');
                        setTimeout(() => search.focus(), 10);
                    }
                }
            });

            if (search) {
                search.addEventListener('input', () => {
                    const q = search.value.trim().toLowerCase();
                    dd.querySelectorAll('.ipa-dd-opt').forEach(opt => {
                        opt.style.display = opt.textContent.toLowerCase().includes(q) ? '' : 'none';
                    });
                });
                search.addEventListener('click', (e) => e.stopPropagation());
            }

            dd.querySelector('.ipa-dd-list').addEventListener('click', (e) => {
                const opt = e.target.closest('.ipa-dd-opt');
                if (!opt) return;
                dd.dataset.value = opt.dataset.value || '';
                trigger.textContent = opt.textContent;
                dd.querySelectorAll('.ipa-dd-opt').forEach(o => o.classList.remove('active'));
                opt.classList.add('active');
                dd.classList.remove('open');
            });
        });

        if (!self._outsideClickBound) {
            self._outsideClickBound = true;
            document.addEventListener('click', (e) => {
                if (!e.target.closest('#ipa_root .ipa-dd')) {
                    document.querySelectorAll('#ipa_root .ipa-dd.open').forEach(o => o.classList.remove('open'));
                }
            });
        }
    },

    setDropdownOptions: function(ddId, options, defaultVal, defaultLabel) {
        const self = window.ItemPurchaseAnalysisModule;
        const dd = document.getElementById(ddId);
        if (!dd) return;
        const list = dd.querySelector('.ipa-dd-list');
        const trigger = dd.querySelector('.ipa-dd-trigger');

        let html = `<div class="ipa-dd-opt active" data-value="${self.escapeHtml(defaultVal)}">${self.escapeHtml(defaultLabel)}</div>`;
        (options || []).forEach(o => {
            html += `<div class="ipa-dd-opt" data-value="${self.escapeHtml(o.value)}">${self.escapeHtml(o.label)}</div>`;
        });
        list.innerHTML = html;
        dd.dataset.value = defaultVal;
        trigger.textContent = defaultLabel;
    },

    setDropdownDisabled: function(ddId, isDisabled) {
        const dd = document.getElementById(ddId);
        if (!dd) return;
        const trigger = dd.querySelector('.ipa-dd-trigger');
        dd.classList.toggle('disabled', isDisabled);
        if (trigger) trigger.disabled = isDisabled;
        if (isDisabled) dd.classList.remove('open');
    },

    loadLookups: async function(companyId) {
        const self = window.ItemPurchaseAnalysisModule;
        try {
            const [employees, vendors, items] = await Promise.all([
                fetch(`api/maintain.php?action=get_employees&company_id=${companyId}`).then(r => r.json()).catch(() => []),
                fetch(`api/maintain.php?action=get_vendors&company_id=${companyId}`).then(r => r.json()).catch(() => []),
                fetch(`api/item_purchase_analysis.php?action=get_items&company_id=${companyId}`).then(r => r.json()).catch(() => [])
            ]);

            if (Array.isArray(employees)) {
                self.setDropdownOptions('ipa_dd_employee', employees.map(e => ({ value: e.id, label: e.name })), '', 'Select Employee...');
            }
            if (Array.isArray(vendors)) {
                self.setupSmartSearch('ipa_vendor_code', 'ipa_vendor_name', 'ipa_vendor_suggest_code', 'ipa_vendor_suggest_name', vendors, 'code', 'name');
            }
            if (Array.isArray(items)) {
                self.setupSmartSearch('ipa_item_code', 'ipa_item_name', 'ipa_item_suggest_code', 'ipa_item_suggest_name', items, 'code', 'name');
            }
        } catch (e) {
            console.error('Lookup load error:', e);
        }
    },

    setupSmartSearch: function(codeId, nameId, codeSuggId, nameSuggId, data, codeProp, nameProp) {
        const self = window.ItemPurchaseAnalysisModule;
        const codeInput = document.getElementById(codeId);
        const nameInput = document.getElementById(nameId);
        const codeSugg = document.getElementById(codeSuggId);
        const nameSugg = document.getElementById(nameSuggId);
        if (!codeInput || !nameInput || !codeSugg || !nameSugg) return;

        let activeIndexCode = -1;
        let activeIndexName = -1;

        const hideSugg = (sugg) => { sugg.style.display = 'none'; sugg.innerHTML = ''; };

        const renderSugg = (sugg, items, isCode) => {
            if (!items.length) { hideSugg(sugg); return; }
            sugg.innerHTML = items.slice(0, 25).map(item => {
                const codeStr = item[codeProp] || '';
                const nameStr = item[nameProp] || '';
                return `<div class="ipa-suggest-item" data-code="${self.escapeHtml(codeStr)}" data-name="${self.escapeHtml(nameStr)}"><b>${self.escapeHtml(codeStr)}</b> &nbsp; ${self.escapeHtml(nameStr)}</div>`;
            }).join('');
            sugg.style.display = 'block';
            if (isCode) activeIndexCode = -1; else activeIndexName = -1;
        };

        const bindSuggClick = (sugg) => {
            sugg.addEventListener('click', (e) => {
                const item = e.target.closest('.ipa-suggest-item');
                if (!item) return;
                codeInput.value = item.dataset.code || '';
                nameInput.value = item.dataset.name || '';
                hideSugg(codeSugg);
                hideSugg(nameSugg);
            });
        };
        bindSuggClick(codeSugg);
        bindSuggClick(nameSugg);

        const updateHighlight = (sugg, index) => {
            const items = sugg.querySelectorAll('.ipa-suggest-item');
            items.forEach((c, i) => {
                if (i === index) {
                    c.classList.add('active');
                    c.scrollIntoView({ block: 'nearest' });
                } else {
                    c.classList.remove('active');
                }
            });
        };

        codeInput.addEventListener('input', () => {
            const val = codeInput.value.toLowerCase().trim();
            if (!val) { hideSugg(codeSugg); nameInput.value = ''; return; }
            const filtered = data.filter(i => (i[codeProp] || '').toLowerCase().includes(val));
            renderSugg(codeSugg, filtered, true);
        });

        nameInput.addEventListener('input', () => {
            const val = nameInput.value.toLowerCase().trim();
            if (!val) { hideSugg(nameSugg); codeInput.value = ''; return; }
            const filtered = data.filter(i => (i[nameProp] || '').toLowerCase().includes(val));
            renderSugg(nameSugg, filtered, false);
        });

        codeInput.addEventListener('focus', function() { this.select(); });
        nameInput.addEventListener('focus', function() { this.select(); });

        const handleKeys = (e, sugg, isCode) => {
            if (sugg.style.display === 'none') return;
            const items = sugg.querySelectorAll('.ipa-suggest-item');
            const max = items.length - 1;
            let currentIdx = isCode ? activeIndexCode : activeIndexName;

            if (e.key === 'ArrowDown') {
                e.preventDefault();
                currentIdx = currentIdx < max ? currentIdx + 1 : max;
                if (isCode) activeIndexCode = currentIdx; else activeIndexName = currentIdx;
                updateHighlight(sugg, currentIdx);
            } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                currentIdx = currentIdx > 0 ? currentIdx - 1 : 0;
                if (isCode) activeIndexCode = currentIdx; else activeIndexName = currentIdx;
                updateHighlight(sugg, currentIdx);
            } else if (e.key === 'Enter' && currentIdx >= 0 && items[currentIdx]) {
                e.preventDefault();
                items[currentIdx].click();
            } else if (e.key === 'Escape') {
                hideSugg(sugg);
            }
        };

        codeInput.addEventListener('keydown', e => handleKeys(e, codeSugg, true));
        nameInput.addEventListener('keydown', e => handleKeys(e, nameSugg, false));

        document.addEventListener('click', (e) => {
            if (!codeInput.contains(e.target) && !codeSugg.contains(e.target)) hideSugg(codeSugg);
            if (!nameInput.contains(e.target) && !nameSugg.contains(e.target)) hideSugg(nameSugg);
        });
    },

    bindEvents: function() {
        const self = window.ItemPurchaseAnalysisModule;
        document.getElementById('ipa_display').addEventListener('click', self.fetchData);
        document.getElementById('ipa_excel').addEventListener('click', self.exportExcel);
        document.getElementById('ipa_print').addEventListener('click', self.printReport);

        const tbody = document.getElementById('ipa_tbody');
        tbody.addEventListener('click', (e) => {
            const tr = e.target.closest('tr[data-idx]');
            if (tr) {
                self.selectedIndex = parseInt(tr.dataset.idx, 10);
                self.updateGridSelection(true);
            }
        });
        tbody.addEventListener('dblclick', (e) => {
            const tr = e.target.closest('tr[data-idx]');
            if (tr) {
                const row = self.reportData[parseInt(tr.dataset.idx, 10)];
                if (row) self.openInvoice(row.invoice_no);
            }
        });

        document.removeEventListener('keydown', self.handleKeyDown);
        document.addEventListener('keydown', self.handleKeyDown);

        document.getElementById('ipa_btn_inv_ledgers').addEventListener('click', () => {
            if (window.openModularPopup) {
                window.openModularPopup('Navigation/Reports/view_inventory_ledgers.html', 'fa-book', 'View Inventory Ledgers', () => {
                    if (window.ViewInventoryLedgersModule && typeof window.ViewInventoryLedgersModule.init === 'function') {
                        window.ViewInventoryLedgersModule.init();
                    }
                }, 'Inventory Ledgers', true, true);
            }
        });

        document.getElementById('ipa_btn_inv_balances').addEventListener('click', () => {
            if (window.openModularPopup) {
                window.openModularPopup('Navigation/Reports/inventory_balances.html', 'fa-boxes', 'Inventory Balances', () => {
                    if (window.InventoryBalancesModule && typeof window.InventoryBalancesModule.init === 'function') {
                        window.InventoryBalancesModule.init();
                    }
                }, 'Inventory Balances', true, true);
            }
        });
    },

    fetchData: async function() {
        const self = window.ItemPurchaseAnalysisModule;
        const session = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
        const companyId = window.selectedCompanyId || session.company_id || 1;

        let url = `api/item_purchase_analysis.php?action=get_report_data&company_id=${encodeURIComponent(companyId)}`;

        if (document.getElementById('ipa_use_item').checked) {
            const itemCode = document.getElementById('ipa_item_code').value.trim();
            if (itemCode) url += `&item_code=${encodeURIComponent(itemCode)}`;
        }
        if (document.getElementById('ipa_use_vendor').checked) {
            const vCode = document.getElementById('ipa_vendor_code').value.trim();
            if (vCode) url += `&vendor_code=${encodeURIComponent(vCode)}`;
        }
        if (document.getElementById('ipa_use_employee').checked) {
            const empId = document.getElementById('ipa_dd_employee').dataset.value || '';
            if (empId) url += `&employee_id=${encodeURIComponent(empId)}`;
        }
        if (document.getElementById('ipa_use_date').checked) {
            url += `&date_from=${encodeURIComponent(document.getElementById('ipa_date_from').value)}`;
            url += `&date_to=${encodeURIComponent(document.getElementById('ipa_date_to').value)}`;
        }

        try {
            const res = await fetch(url);
            if (res.ok) {
                const data = await res.json();
                if (data.error) {
                    alert(data.error);
                } else {
                    self.reportData = Array.isArray(data) ? data : [];
                    self.selectedIndex = -1;
                    self.renderMainGrid();
                }
            } else {
                alert('Failed to fetch data.');
            }
        } catch (e) {
            console.error(e);
            alert('Error fetching data.');
        }
    },

    renderMainGrid: function() {
        const self = window.ItemPurchaseAnalysisModule;
        const tbody = document.getElementById('ipa_tbody');

        let tBags = 0, tQty = 0, tGross = 0, tDisc = 0, tExcl = 0, tSales = 0, tFur = 0, tIncl = 0;

        if (self.reportData.length === 0) {
            tbody.innerHTML = `<tr><td colspan="14" style="text-align:center; padding:18px; color:#64748b;">No records found</td></tr>`;
        } else {
            const rowsHtml = self.reportData.map((row, idx) => {
                const hasBags = row.bags !== null && row.bags !== undefined && row.bags !== '';
                const bags = hasBags ? (parseFloat(row.bags) || 0) : null;
                const qty = parseFloat(row.quantity) || 0;
                const rate = parseFloat(row.rate) || 0;
                const gross = parseFloat(row.gross_amount) || 0;
                const disc = parseFloat(row.discount) || 0;
                const excl = parseFloat(row.amt_excl_tax) || 0;
                const sales = parseFloat(row.sales_tax) || 0;
                const fur = parseFloat(row.fur_tax) || 0;
                const incl = parseFloat(row.amt_incl_tax) || 0;

                if (hasBags) tBags += bags;
                tQty += qty;
                tGross += gross;
                tDisc += disc;
                tExcl += excl;
                tSales += sales;
                tFur += fur;
                tIncl += incl;

                return `<tr data-idx="${idx}">
                    <td style="text-align:center;"><span class="ipa-row-pointer"></span></td>
                    <td>${self.escapeHtml(row.invoice_no)}</td>
                    <td style="text-align:center;">${self.escapeHtml(row.date)}</td>
                    <td title="${self.escapeHtml(row.vendor_name)}">${self.escapeHtml(row.vendor_name)}</td>
                    <td style="text-align:right;">${hasBags ? self.formatNumber(bags) : '-'}</td>
                    <td style="text-align:right;">${self.formatNumber(qty)}</td>
                    <td style="text-align:center;">${self.escapeHtml(row.unit)}</td>
                    <td style="text-align:right;">${self.formatNumber(rate)}</td>
                    <td style="text-align:right;">${self.formatNumber(gross)}</td>
                    <td style="text-align:right;">${self.formatNumber(disc)}</td>
                    <td style="text-align:right;">${self.formatNumber(excl)}</td>
                    <td style="text-align:right;">${self.formatNumber(sales)}</td>
                    <td style="text-align:right;">${self.formatNumber(fur)}</td>
                    <td style="text-align:right; font-weight:600;">${self.formatNumber(incl)}</td>
                </tr>`;
            });
            tbody.innerHTML = rowsHtml.join('');
        }

        document.getElementById('ipa_tot_bags').textContent = self.formatNumber(tBags);
        document.getElementById('ipa_tot_qty').textContent = self.formatNumber(tQty);
        document.getElementById('ipa_tot_gross').textContent = self.formatNumber(tGross);
        document.getElementById('ipa_tot_disc').textContent = self.formatNumber(tDisc);
        document.getElementById('ipa_tot_excl').textContent = self.formatNumber(tExcl);
        document.getElementById('ipa_tot_sales').textContent = self.formatNumber(tSales);
        document.getElementById('ipa_tot_fur').textContent = self.formatNumber(tFur);
        document.getElementById('ipa_tot_incl').textContent = self.formatNumber(tIncl);

        self.updateGridSelection(false);
    },

    updateGridSelection: function(scrollIntoView = false) {
        const self = window.ItemPurchaseAnalysisModule;
        const tbody = document.getElementById('ipa_tbody');
        if (!tbody) return;
        tbody.querySelectorAll('tr[data-idx]').forEach((row, idx) => {
            if (idx === self.selectedIndex) {
                row.classList.add('selected');
                if (scrollIntoView) row.scrollIntoView({ block: 'nearest' });
            } else {
                row.classList.remove('selected');
            }
        });
    },

    handleKeyDown: function(e) {
        const self = window.ItemPurchaseAnalysisModule;
        const root = document.getElementById('ipa_root');
        if (!root || !root.offsetParent || self.reportData.length === 0) return;

        if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT' || e.target.tagName === 'TEXTAREA') return;

        const maxIdx = self.reportData.length - 1;
        let nextIdx = self.selectedIndex;

        if (e.key === 'ArrowDown') {
            nextIdx = self.selectedIndex < maxIdx ? self.selectedIndex + 1 : maxIdx;
        } else if (e.key === 'ArrowUp') {
            nextIdx = self.selectedIndex > 0 ? self.selectedIndex - 1 : 0;
        } else if (e.key === 'PageDown') {
            nextIdx = Math.min(maxIdx, (self.selectedIndex === -1 ? 0 : self.selectedIndex) + 12);
        } else if (e.key === 'PageUp') {
            nextIdx = Math.max(0, (self.selectedIndex === -1 ? 0 : self.selectedIndex) - 12);
        } else if (e.key === 'Home') {
            nextIdx = 0;
        } else if (e.key === 'End') {
            nextIdx = maxIdx;
        } else if (e.key === 'Enter') {
            if (self.selectedIndex >= 0 && self.selectedIndex <= maxIdx) {
                e.preventDefault();
                self.openInvoice(self.reportData[self.selectedIndex].invoice_no);
            }
            return;
        } else {
            return;
        }

        e.preventDefault();
        self.selectedIndex = nextIdx;
        self.updateGridSelection(true);
    },

    openInvoice: function(serialNo) {
        if (!serialNo) return;
        const session = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
        const companyId = window.selectedCompanyId || session.company_id || 1;

        const initCb = async () => {
            try {
                if (window.PIModule && window.PIModule.init) await window.PIModule.init();
                const res = await fetch(`api/purchases.php?action=get_invoice&serial_no=${serialNo}&company_id=${companyId}`);
                if (res.ok) {
                    const data = await res.json();
                    if (!data.error && window.PIModule && window.PIModule.loadInvoiceData) {
                        window.PIModule.loadInvoiceData(data);
                    }
                }
            } catch (e) { console.error('Error loading invoice:', e); }
        };

        if (window.openModularPopup) {
            window.openModularPopup('Navigation/Purchases/purchase_invoice.html', 'fa-file-invoice-dollar', 'Purchase Invoice', initCb, 'Purchase Invoice', true, true);
        }
    },

    exportExcel: function() {
        const self = window.ItemPurchaseAnalysisModule;
        if (!self.reportData || self.reportData.length === 0) {
            alert('No data to export.');
            return;
        }

        const headers = [
            'Invoice No.', 'Date', 'Vendor', 'Bags', 'Quantity', 'Unit', 'Rate',
            'Gross Amount', 'Discount', 'Amt. Excl. Tax', 'Sales Tax', 'Fur. Tax', 'Amt. Incl. Tax'
        ];
        const csvEsc = (v) => `"${String(v == null ? '' : v).replace(/"/g, '""')}"`;

        const lines = [headers.map(csvEsc).join(',')];
        self.reportData.forEach(r => {
            const hasBags = r.bags !== null && r.bags !== undefined && r.bags !== '';
            lines.push([
                r.invoice_no || '',
                r.date || '',
                r.vendor_name || '',
                hasBags ? (parseFloat(r.bags) || 0).toFixed(2) : '-',
                (parseFloat(r.quantity) || 0).toFixed(2),
                r.unit || '',
                (parseFloat(r.rate) || 0).toFixed(2),
                (parseFloat(r.gross_amount) || 0).toFixed(2),
                (parseFloat(r.discount) || 0).toFixed(2),
                (parseFloat(r.amt_excl_tax) || 0).toFixed(2),
                (parseFloat(r.sales_tax) || 0).toFixed(2),
                (parseFloat(r.fur_tax) || 0).toFixed(2),
                (parseFloat(r.amt_incl_tax) || 0).toFixed(2)
            ].map(csvEsc).join(','));
        });

        lines.push([
            '', '', 'Totals Rs.',
            document.getElementById('ipa_tot_bags').textContent.replace(/,/g, ''),
            document.getElementById('ipa_tot_qty').textContent.replace(/,/g, ''),
            '', '',
            document.getElementById('ipa_tot_gross').textContent.replace(/,/g, ''),
            document.getElementById('ipa_tot_disc').textContent.replace(/,/g, ''),
            document.getElementById('ipa_tot_excl').textContent.replace(/,/g, ''),
            document.getElementById('ipa_tot_sales').textContent.replace(/,/g, ''),
            document.getElementById('ipa_tot_fur').textContent.replace(/,/g, ''),
            document.getElementById('ipa_tot_incl').textContent.replace(/,/g, '')
        ].map(csvEsc).join(','));

        const blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `Item_Purchase_Analysis_${self.getLocalDateStr()}.csv`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    },

    printReport: async function() {
        const self = window.ItemPurchaseAnalysisModule;
        if (!self.reportData || self.reportData.length === 0) {
            alert('No data to print.');
            return;
        }

        const session = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
        const companyId = window.selectedCompanyId || session.company_id || 1;
        const themeColor = getComputedStyle(document.documentElement).getPropertyValue('--theme-primary').trim() || '#0f4c5c';

        let companyInfo = { name: '', address: '', phone: '', email: '' };
        try {
            const res = await fetch(`api/admin.php?action=get_company&company_id=${companyId}&_cb=${Date.now()}`);
            if (res.ok) {
                const data = await res.json();
                if (data && !data.error) {
                    companyInfo = {
                        name: (data.name || '').trim(),
                        address: (data.address || '').trim(),
                        phone: (data.phone || '').trim(),
                        email: (data.email || '').trim()
                    };
                }
            }
        } catch (e) { console.error('Could not fetch company info for print:', e); }

        const companyName = companyInfo.name || session.company_name || 'SOFTIFYX TECHNOLOGIES';
        const actualLogo = (typeof window.getCompanyLogo === 'function')
            ? window.getCompanyLogo()
            : ((typeof logoData !== 'undefined' && logoData) ? logoData : 'assets/logos/logo.png');
        const baseUrl = window.location.origin + window.location.pathname.replace(/[^/]*$/, '');

        const filterParts = [];
        if (document.getElementById('ipa_use_item').checked && document.getElementById('ipa_item_name').value) {
            filterParts.push(`Item: ${document.getElementById('ipa_item_name').value}`);
        }
        if (document.getElementById('ipa_use_vendor').checked && document.getElementById('ipa_vendor_name').value) {
            filterParts.push(`Vendor: ${document.getElementById('ipa_vendor_name').value}`);
        }
        if (document.getElementById('ipa_use_employee').checked) {
            filterParts.push(`Employee: ${document.querySelector('#ipa_dd_employee .ipa-dd-trigger').textContent}`);
        }
        if (document.getElementById('ipa_use_date').checked) {
            filterParts.push(`Period: ${document.getElementById('ipa_date_from').value} to ${document.getElementById('ipa_date_to').value}`);
        }
        const filtersHtml = filterParts.join(' | ');

        const rowsHtml = self.reportData.map(r => {
            const hasBags = r.bags !== null && r.bags !== undefined && r.bags !== '';
            return `
            <tr>
                <td>${self.escapeHtml(r.invoice_no)}</td>
                <td style="text-align:center;">${self.escapeHtml(r.date)}</td>
                <td>${self.escapeHtml(r.vendor_name)}</td>
                <td style="text-align:right;">${hasBags ? self.formatNumber(r.bags) : '-'}</td>
                <td style="text-align:right;">${self.formatNumber(r.quantity)}</td>
                <td style="text-align:center;">${self.escapeHtml(r.unit)}</td>
                <td style="text-align:right;">${self.formatNumber(r.rate)}</td>
                <td style="text-align:right;">${self.formatNumber(r.gross_amount)}</td>
                <td style="text-align:right;">${self.formatNumber(r.discount)}</td>
                <td style="text-align:right;">${self.formatNumber(r.amt_excl_tax)}</td>
                <td style="text-align:right;">${self.formatNumber(r.sales_tax)}</td>
                <td style="text-align:right;">${self.formatNumber(r.fur_tax)}</td>
                <td style="text-align:right; font-weight:bold;">${self.formatNumber(r.amt_incl_tax)}</td>
            </tr>`;
        }).join('');

        const printContent = `<!DOCTYPE html>
        <html>
        <head>
            <title>Item Purchase Analysis</title>
            <base href="${baseUrl}">
            <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/5.15.4/css/all.min.css">
            <style>
                @page { margin: 0; size: A4 landscape; }
                body { font-family: 'Segoe UI', Arial, sans-serif; font-size: 9px; color: #000; margin: 8mm; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
                .header-area { display: flex; justify-content: space-between; border-bottom: 2px solid ${themeColor}; padding-bottom: 8px; margin-bottom: 10px; }
                .logo-box { width: 70px; height: 70px; display: flex; align-items: center; justify-content: center; }
                .logo-box img { max-width: 100%; max-height: 100%; object-fit: contain; }
                .company-info { flex: 1; padding-left: 14px; display: flex; flex-direction: column; justify-content: center; }
                .company-name { color: ${themeColor}; font-size: 17px; font-weight: bold; margin: 0 0 5px 0; text-transform: uppercase; }
                .company-contacts { font-size: 9px; line-height: 1.5; }
                .company-contacts i { color: ${themeColor}; width: 12px; text-align: center; margin-right: 3px; }
                .invoice-badge-area { text-align: right; min-width: 160px; display: flex; flex-direction: column; align-items: flex-end; justify-content: center; }
                .invoice-title { color: ${themeColor}; font-size: 12px; font-weight: bold; text-transform: uppercase; }
                table { width: 100%; border-collapse: collapse; font-size: 9px; }
                th, td { border: 1px solid #cbd5e1; padding: 3px 4px; }
                th { background: ${themeColor}; color: #fff; font-weight: bold; text-transform: uppercase; }
                .tot-row td { background: #f1f5f9; font-weight: bold; }
            </style>
        </head>
        <body>
            <div class="header-area">
                <div class="logo-box"><img src="${actualLogo}" alt="Logo" onerror="this.style.display='none'"></div>
                <div class="company-info">
                    <div class="company-name">${self.escapeHtml(companyName)}</div>
                    <div class="company-contacts">
                        <div><i class="fas fa-map-marker-alt"></i> ${self.escapeHtml(companyInfo.address)}</div>
                        <div><i class="fas fa-phone-alt"></i> ${self.escapeHtml(companyInfo.phone)} &nbsp;&nbsp; <i class="fas fa-envelope"></i> ${self.escapeHtml(companyInfo.email)}</div>
                    </div>
                </div>
                <div class="invoice-badge-area">
                    <div class="invoice-title">Item Purchase Analysis</div>
                </div>
            </div>
            ${filtersHtml ? `<div style="margin-bottom:8px; font-weight:bold; font-size:10px; color:#334155;">${self.escapeHtml(filtersHtml)}</div>` : ''}
            <table>
                <thead>
                    <tr>
                        <th style="text-align:left;">Inv No.</th>
                        <th style="text-align:center;">Date</th>
                        <th style="text-align:left;">Vendor</th>
                        <th style="text-align:right;">Bags</th>
                        <th style="text-align:right;">Quantity</th>
                        <th style="text-align:center;">Unit</th>
                        <th style="text-align:right;">Rate</th>
                        <th style="text-align:right;">Gross Amt</th>
                        <th style="text-align:right;">Discount</th>
                        <th style="text-align:right;">Amt Excl Tax</th>
                        <th style="text-align:right;">Sales Tax</th>
                        <th style="text-align:right;">Fur. Tax</th>
                        <th style="text-align:right;">Amt Incl Tax</th>
                    </tr>
                </thead>
                <tbody>
                    ${rowsHtml}
                    <tr class="tot-row">
                        <td colspan="3" style="text-align:right; font-style:italic;">Totals Rs.</td>
                        <td style="text-align:right;">${document.getElementById('ipa_tot_bags').textContent}</td>
                        <td style="text-align:right;">${document.getElementById('ipa_tot_qty').textContent}</td>
                        <td colspan="2"></td>
                        <td style="text-align:right;">${document.getElementById('ipa_tot_gross').textContent}</td>
                        <td style="text-align:right;">${document.getElementById('ipa_tot_disc').textContent}</td>
                        <td style="text-align:right;">${document.getElementById('ipa_tot_excl').textContent}</td>
                        <td style="text-align:right;">${document.getElementById('ipa_tot_sales').textContent}</td>
                        <td style="text-align:right;">${document.getElementById('ipa_tot_fur').textContent}</td>
                        <td style="text-align:right;">${document.getElementById('ipa_tot_incl').textContent}</td>
                    </tr>
                </tbody>
            </table>
            <div style="display:flex; justify-content:space-between; color:#64748b; font-size:9px; margin-top:12px; font-style:italic;">
                <span>Printed by: ${self.escapeHtml(session.name || session.username || 'User')}</span>
                <span>Generated: ${new Date().toLocaleString()} | SoftifyX ERP</span>
            </div>
            <script>window.onload = function() { window.print(); window.close(); }</script>
        </body>
        </html>`;

        const printWin = window.open('', '_blank');
        printWin.document.write(printContent);
        printWin.document.close();
        printWin.focus();
    }
};

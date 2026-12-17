window.PaymentsReportsModule = {
    allVendors: [],
    allEmployees: [],
    reportData: [],
    selectedIndex: -1,
    ddState: {},

    getLocalDateStr: function(d = new Date()) {
        const y = d.getFullYear();
        const m = String(d.getMonth() + 1).padStart(2, '0');
        const day = String(d.getDate()).padStart(2, '0');
        return `${y}-${m}-${day}`;
    },

    escapeHtml: function(str) {
        return String(str ?? '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    },

    init: function() {
        const self = window.PaymentsReportsModule;
        const marker = document.getElementById('payr_tbody');
        if (marker && marker.dataset.payrBound === '1') return;
        if (marker) marker.dataset.payrBound = '1';
        self.initialized = true;

        self.selectedIndex = -1;
        self.reportData = [];
        document.getElementById('payr_tbody').innerHTML = '';
        self.updateTotals();

        self.initCustomDropdowns();

        // Bind Checkboxes
        document.getElementById('payr_use_type').addEventListener('change', function() {
            self.setDropdownDisabled('payr_payment_type', !this.checked);
        });
        document.getElementById('payr_use_vendor_type').addEventListener('change', function() {
            self.setDropdownDisabled('payr_vendor_type', !this.checked);
        });
        document.getElementById('payr_use_vendor').addEventListener('change', function() {
            document.getElementById('payr_vendor_code').disabled = !this.checked;
            document.getElementById('payr_vendor_name').disabled = !this.checked;
            if (!this.checked) {
                document.getElementById('payr_vendor_code').value = '';
                document.getElementById('payr_vendor_name').value = '';
                document.getElementById('payr_vendor_id').value = '';
                document.getElementById('payr_vendor_suggest').style.display = 'none';
            } else {
                document.getElementById('payr_vendor_code').focus();
            }
        });
        document.getElementById('payr_use_employee').addEventListener('change', function() {
            self.setDropdownDisabled('payr_employee', !this.checked);
        });
        document.getElementById('payr_use_date').addEventListener('change', function() {
            document.getElementById('payr_date_from').disabled = !this.checked;
            document.getElementById('payr_date_to').disabled = !this.checked;
        });

        // Bind Action Buttons
        document.getElementById('payr_btn_display').addEventListener('click', () => self.fetchPayments());
        document.getElementById('payr_btn_excel').addEventListener('click', () => self.exportExcel());
        document.getElementById('payr_btn_print').addEventListener('click', () => self.printReport());

        // Table delegated click & dblclick
        const tbody = document.getElementById('payr_tbody');
        tbody.addEventListener('click', (e) => {
            const tr = e.target.closest('tr[data-index]');
            if (!tr) return;
            const idx = parseInt(tr.dataset.index, 10);
            if (!isNaN(idx)) self.selectRow(idx);
        });
        tbody.addEventListener('dblclick', (e) => {
            const tr = e.target.closest('tr[data-index]');
            if (!tr) return;
            const idx = parseInt(tr.dataset.index, 10);
            const row = self.reportData[idx];
            if (row) self.openVoucher(row);
        });

        if (window._globalPayrKeydownBound) {
            window._globalPayrKeydownBound = false;
        }

        // Wrapper-scoped keyboard navigation
        const rootEl = document.getElementById('payr_root');
        if (rootEl) {
            rootEl.addEventListener('keydown', (e) => {
                if (e.target.closest('input, select, textarea, .payr-dd-trigger')) return;
                const navKeys = ['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', 'Home', 'End', 'Enter'];
                if (!navKeys.includes(e.key)) return;
                if (!self.reportData || self.reportData.length === 0) return;

                e.preventDefault();
                e.stopPropagation();

                if (e.key === 'Enter') {
                    if (self.selectedIndex >= 0 && self.reportData[self.selectedIndex]) {
                        self.openVoucher(self.reportData[self.selectedIndex]);
                    }
                    return;
                }

                const container = document.getElementById('payr_table_container');
                const firstRow = tbody.querySelector('tr[data-index]');
                const rowH = firstRow ? (firstRow.offsetHeight || 22) : 22;
                const pageStep = container ? Math.max(10, Math.floor(container.clientHeight / rowH) - 1) : 12;

                let targetIdx = self.selectedIndex;
                if (e.key === 'ArrowDown') targetIdx = self.selectedIndex < 0 ? 0 : Math.min(self.reportData.length - 1, self.selectedIndex + 1);
                else if (e.key === 'ArrowUp') targetIdx = self.selectedIndex < 0 ? 0 : Math.max(0, self.selectedIndex - 1);
                else if (e.key === 'PageDown') targetIdx = self.selectedIndex < 0 ? Math.min(self.reportData.length - 1, pageStep) : Math.min(self.reportData.length - 1, self.selectedIndex + pageStep);
                else if (e.key === 'PageUp') targetIdx = self.selectedIndex < 0 ? 0 : Math.max(0, self.selectedIndex - pageStep);
                else if (e.key === 'Home') targetIdx = 0;
                else if (e.key === 'End') targetIdx = self.reportData.length - 1;

                self.selectRow(targetIdx);
            });
        }

        // Load Lookups & Suggest
        self.loadDropdowns();
        self.setupVendorSuggest();

        // Set local dates
        const today = self.getLocalDateStr();
        document.getElementById('payr_date_from').value = today;
        document.getElementById('payr_date_to').value = today;
    },

    initCustomDropdowns: function() {
        const configs = [
            { ddId: 'payr_payment_type_dd', hiddenId: 'payr_payment_type', placeholder: 'All', defaultValue: 'all', staticItems: [
                { id: 'bpv', name: 'Bank Payment' },
                { id: 'cpv', name: 'Cash Payment' },
                { id: 'jv', name: 'JV Payment' }
            ]},
            { ddId: 'payr_vendor_type_dd', hiddenId: 'payr_vendor_type', placeholder: 'All', defaultValue: 'all' },
            { ddId: 'payr_employee_dd', hiddenId: 'payr_employee', placeholder: 'Select Employee...', defaultValue: '' }
        ];

        configs.forEach(cfg => {
            const root = document.getElementById(cfg.ddId);
            if (!root) return;
            const trigger = root.querySelector('.payr-dd-trigger');
            const search = root.querySelector('.payr-dd-search');
            const list = root.querySelector('.payr-dd-list');
            const hidden = document.getElementById(cfg.hiddenId);

            this.ddState[cfg.hiddenId] = {
                root, trigger, search, list, hidden,
                placeholder: cfg.placeholder,
                defaultValue: cfg.defaultValue,
                items: []
            };

            if (cfg.staticItems) {
                this.populateCustomDropdown(cfg.hiddenId, cfg.staticItems, cfg.placeholder, cfg.defaultValue);
            }

            trigger.addEventListener('click', (e) => {
                e.stopPropagation();
                if (root.classList.contains('disabled')) return;
                const wasOpen = root.classList.contains('open');
                this.closeAllDropdowns();
                if (!wasOpen) {
                    root.classList.add('open');
                    search.value = '';
                    this.renderDropdownList(cfg.hiddenId, '');
                    setTimeout(() => search.focus(), 10);
                }
            });

            trigger.addEventListener('keydown', (e) => {
                if (root.classList.contains('disabled')) return;
                if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowDown') {
                    e.preventDefault();
                    if (!root.classList.contains('open')) trigger.click();
                }
            });

            search.addEventListener('input', () => {
                this.renderDropdownList(cfg.hiddenId, search.value);
            });

            search.addEventListener('keydown', (e) => {
                const visibleItems = Array.from(list.querySelectorAll('.payr-dd-item'));
                if (!visibleItems.length) return;
                let idx = visibleItems.findIndex(el => el.classList.contains('active'));
                if (e.key === 'ArrowDown') {
                    e.preventDefault();
                    idx = (idx + 1) % visibleItems.length;
                    visibleItems.forEach((el, i) => el.classList.toggle('active', i === idx));
                    visibleItems[idx].scrollIntoView({ block: 'nearest' });
                } else if (e.key === 'ArrowUp') {
                    e.preventDefault();
                    idx = (idx - 1 + visibleItems.length) % visibleItems.length;
                    visibleItems.forEach((el, i) => el.classList.toggle('active', i === idx));
                    visibleItems[idx].scrollIntoView({ block: 'nearest' });
                } else if (e.key === 'Enter') {
                    e.preventDefault();
                    const target = visibleItems[idx >= 0 ? idx : 0];
                    if (target) target.click();
                } else if (e.key === 'Escape') {
                    root.classList.remove('open');
                    trigger.focus();
                }
            });

            list.addEventListener('click', (e) => {
                const itemEl = e.target.closest('.payr-dd-item');
                if (!itemEl) return;
                const val = itemEl.dataset.value ?? '';
                const label = itemEl.dataset.label || cfg.placeholder;
                hidden.value = val;
                trigger.textContent = label;
                root.classList.remove('open');
                this.renderDropdownList(cfg.hiddenId, '');
            });
        });

        if (!window._payrDdGlobalClick) {
            window._payrDdGlobalClick = true;
            document.addEventListener('click', (e) => {
                if (!e.target.closest('.payr-dd')) {
                    document.querySelectorAll('.payr-dd.open').forEach(dd => dd.classList.remove('open'));
                }
            });
        }
    },

    closeAllDropdowns: function() {
        document.querySelectorAll('#payr_root .payr-dd.open').forEach(dd => dd.classList.remove('open'));
    },

    setDropdownDisabled: function(hiddenId, disabled) {
        const st = this.ddState[hiddenId];
        if (!st) return;
        st.root.classList.toggle('disabled', !!disabled);
        if (disabled) st.root.classList.remove('open');
    },

    populateCustomDropdown: function(hiddenId, items, defaultText, defaultValue = '') {
        const st = this.ddState[hiddenId];
        if (!st) return;
        st.placeholder = defaultText || st.placeholder;
        st.defaultValue = defaultValue;
        st.items = Array.isArray(items) ? items.map(item => ({
            value: String(item.id ?? ''),
            label: String(item.name || item.code || '')
        })) : [];
        st.hidden.value = defaultValue;
        st.trigger.textContent = st.placeholder;
        this.renderDropdownList(hiddenId, '');
    },

    renderDropdownList: function(hiddenId, query) {
        const st = this.ddState[hiddenId];
        if (!st) return;
        const q = (query || '').trim().toLowerCase();
        const curVal = st.hidden.value;
        const filtered = q ? st.items.filter(it => it.label.toLowerCase().includes(q)) : st.items;

        let html = `<div class="payr-dd-item${curVal === st.defaultValue ? ' selected' : ''}" data-value="${this.escapeHtml(st.defaultValue)}" data-label="${this.escapeHtml(st.placeholder)}">${this.escapeHtml(st.placeholder)}</div>`;
        for (let i = 0; i < filtered.length; i++) {
            const it = filtered[i];
            const sel = it.value === curVal ? ' selected' : '';
            html += `<div class="payr-dd-item${sel}" data-value="${this.escapeHtml(it.value)}" data-label="${this.escapeHtml(it.label)}">${this.escapeHtml(it.label)}</div>`;
        }
        st.list.innerHTML = html;
    },

    loadDropdowns: async function() {
        const self = window.PaymentsReportsModule;
        const companyId = window.selectedCompanyId || (JSON.parse(localStorage.getItem('softifyx_session') || '{}')).company_id || 1;

        const safeJson = async (url) => {
            try {
                const res = await fetch(url);
                if (!res.ok) return [];
                const data = await res.json();
                return Array.isArray(data) ? data : [];
            } catch (e) {
                console.error('Lookup error:', url, e);
                return [];
            }
        };

        const [vendors, vendorTypes, employees] = await Promise.all([
            safeJson(`api/maintain.php?action=get_vendors&company_id=${companyId}`),
            safeJson(`api/payments_reports.php?action=get_vendor_categories&company_id=${companyId}`),
            safeJson(`api/maintain.php?action=get_employees&company_id=${companyId}`)
        ]);

        self.allVendors = vendors;
        self.allEmployees = employees;
        self.populateCustomDropdown('payr_vendor_type', vendorTypes, 'All', 'all');
        self.populateCustomDropdown('payr_employee', employees, 'Select Employee...', '');
    },

    setupVendorSuggest: function() {
        const self = window.PaymentsReportsModule;
        const codeInput = document.getElementById('payr_vendor_code');
        const nameInput = document.getElementById('payr_vendor_name');
        const idInput = document.getElementById('payr_vendor_id');
        const suggest = document.getElementById('payr_vendor_suggest');

        let currentFocus = -1;

        const updateSuggestHighlight = (items) => {
            items.forEach((item, idx) => {
                item.classList.toggle('active', idx === currentFocus);
                if (idx === currentFocus) item.scrollIntoView({ block: 'nearest' });
            });
        };

        const showSuggestions = (query) => {
            if (!query || query.trim() === '') {
                suggest.style.display = 'none';
                return;
            }
            const q = query.toLowerCase();
            const matches = self.allVendors.filter(v =>
                (v.name && v.name.toLowerCase().includes(q)) ||
                (v.code && v.code.toLowerCase().includes(q))
            ).slice(0, 50);

            if (matches.length === 0) {
                suggest.style.display = 'none';
                return;
            }

            suggest.innerHTML = matches.map((v, idx) =>
                `<div data-idx="${idx}">${self.escapeHtml(v.code || '')} &nbsp; ${self.escapeHtml(v.name || '')}</div>`
            ).join('');
            suggest.querySelectorAll('div').forEach((div, idx) => {
                div.addEventListener('click', () => {
                    const v = matches[idx];
                    codeInput.value = v.code || '';
                    nameInput.value = v.name || '';
                    idInput.value = v.coa_list_id || v.id;
                    suggest.style.display = 'none';
                });
            });

            suggest.style.display = 'block';
            currentFocus = -1;
        };

        codeInput.addEventListener('input', (e) => { idInput.value = ''; showSuggestions(e.target.value); });
        nameInput.addEventListener('input', (e) => { idInput.value = ''; showSuggestions(e.target.value); });

        const onKeydown = (e) => {
            if (suggest.style.display !== 'block') return;
            const items = suggest.querySelectorAll('div');
            if (!items.length) return;
            if (e.key === 'ArrowDown') {
                e.preventDefault();
                currentFocus = (currentFocus + 1) % items.length;
                updateSuggestHighlight(items);
            } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                currentFocus = (currentFocus - 1 + items.length) % items.length;
                updateSuggestHighlight(items);
            } else if (e.key === 'Enter') {
                e.preventDefault();
                const target = items[currentFocus >= 0 ? currentFocus : 0];
                if (target) target.click();
            } else if (e.key === 'Escape') {
                suggest.style.display = 'none';
            }
        };

        codeInput.addEventListener('keydown', onKeydown);
        nameInput.addEventListener('keydown', onKeydown);

        if (!window._payrDocClickBound) {
            window._payrDocClickBound = true;
            document.addEventListener('click', (e) => {
                const c = document.getElementById('payr_vendor_code');
                const n = document.getElementById('payr_vendor_name');
                const s = document.getElementById('payr_vendor_suggest');
                if (s && e.target !== c && e.target !== n && !s.contains(e.target)) {
                    s.style.display = 'none';
                }
            });
        }
    },

    fetchPayments: async function() {
        const self = window.PaymentsReportsModule;
        const companyId = window.selectedCompanyId || (JSON.parse(localStorage.getItem('softifyx_session') || '{}')).company_id || 1;
        const tbody = document.getElementById('payr_tbody');

        tbody.innerHTML = '<tr><td colspan="12" style="text-align:center; padding:20px; color:#64748b;">Loading...</td></tr>';

        const useType = document.getElementById('payr_use_type').checked;
        const docType = useType ? document.getElementById('payr_payment_type').value : 'all';

        const useVendorType = document.getElementById('payr_use_vendor_type').checked;
        const vendorTypeId = useVendorType ? document.getElementById('payr_vendor_type').value : '';

        const useVendor = document.getElementById('payr_use_vendor').checked;
        const vendorId = useVendor ? document.getElementById('payr_vendor_id').value : '';

        const useEmployee = document.getElementById('payr_use_employee').checked;
        const employeeId = useEmployee ? document.getElementById('payr_employee').value : '';

        const useDate = document.getElementById('payr_use_date').checked;
        const dateFrom = useDate ? document.getElementById('payr_date_from').value : '';
        const dateTo = useDate ? document.getElementById('payr_date_to').value : '';

        let url = `api/payments_reports.php?action=get_payments_report&company_id=${companyId}&doc_type=${encodeURIComponent(docType)}`;
        if (useVendorType && vendorTypeId && vendorTypeId !== 'all') url += `&vendor_type_id=${encodeURIComponent(vendorTypeId)}`;
        if (vendorId) url += `&vendor_id=${encodeURIComponent(vendorId)}`;
        if (employeeId) url += `&employee_id=${encodeURIComponent(employeeId)}`;
        if (dateFrom) url += `&date_from=${encodeURIComponent(dateFrom)}`;
        if (dateTo) url += `&date_to=${encodeURIComponent(dateTo)}`;

        try {
            const response = await fetch(url);
            const data = await response.json();
            if (data.error) throw new Error(data.error);

            self.reportData = Array.isArray(data) ? data : [];
            self.selectedIndex = -1;

            if (self.reportData.length === 0) {
                tbody.innerHTML = '<tr><td colspan="12" style="text-align:center; padding:20px; color:#64748b;">No records found.</td></tr>';
                self.updateTotals();
                return;
            }

            let tPaid = 0, tWht = 0, tFlood = 0, tSales = 0, tAdv = 0, tDisc = 0;
            const rowsHtml = new Array(self.reportData.length);

            for (let index = 0; index < self.reportData.length; index++) {
                const row = self.reportData[index];
                const paid = parseFloat(row.amount_paid) || 0;
                const wht = parseFloat(row.wh_tax) || 0;
                const flood = parseFloat(row.flood_tax) || 0;
                const stax = parseFloat(row.sales_tax) || 0;
                const adv = parseFloat(row.advance_adj) || 0;
                const disc = parseFloat(row.discount) || 0;

                tPaid += paid; tWht += wht; tFlood += flood;
                tSales += stax; tAdv += adv; tDisc += disc;

                rowsHtml[index] = `
                    <tr data-index="${index}">
                        <td style="text-align: center;"><span class="payr-row-pointer"></span></td>
                        <td style="text-align:center;">${self.escapeHtml(row.date_fmt || '')}</td>
                        <td style="text-align:center;">${self.escapeHtml(row.tran_no || '')}</td>
                        <td title="${self.escapeHtml(row.vendor_name || '')}">${self.escapeHtml(row.vendor_name || '')}</td>
                        <td title="${self.escapeHtml(row.cash_bank_name || '')}">${self.escapeHtml(row.cash_bank_name || '')}</td>
                        <td style="text-align:center;">${self.escapeHtml(row.cheque_no || '')}</td>
                        <td style="text-align:right;">${self.formatNumber(paid)}</td>
                        <td style="text-align:right;">${self.formatNumber(wht)}</td>
                        <td style="text-align:right;">${self.formatNumber(flood)}</td>
                        <td style="text-align:right;">${self.formatNumber(stax)}</td>
                        <td style="text-align:right;">${self.formatNumber(adv)}</td>
                        <td style="text-align:right;">${self.formatNumber(disc)}</td>
                    </tr>
                `;
            }

            tbody.innerHTML = rowsHtml.join('');
            self.updateTotals(tPaid, tWht, tFlood, tSales, tAdv, tDisc);
        } catch (e) {
            console.error('Fetch error:', e);
            tbody.innerHTML = `<tr><td colspan="12" style="text-align:center; padding:20px; color:red;">Error loading data: ${self.escapeHtml(e.message)}</td></tr>`;
            self.updateTotals();
        }
    },

    selectRow: function(index) {
        const tbody = document.getElementById('payr_tbody');
        if (!tbody) return;
        const prev = tbody.querySelector('tr.selected');
        if (prev) prev.classList.remove('selected');
        const target = tbody.querySelector(`tr[data-index="${index}"]`);
        if (target) {
            target.classList.add('selected');
            this.selectedIndex = index;
            target.scrollIntoView({ block: 'nearest' });
            const rootEl = document.getElementById('payr_root');
            if (rootEl && document.activeElement !== rootEl) {
                rootEl.focus({ preventScroll: true });
            }
        }
    },

    openVoucher: function(row) {
        if (!row) return;
        const companyId = window.selectedCompanyId || (JSON.parse(localStorage.getItem('softifyx_session') || '{}')).company_id || 1;
        const sn = parseInt(row.serial_no, 10);
        if (row.doc_type === 'BPV') {
            window.openModularPopup('Navigation/Purchases/bank_payments.html', 'fa-university', 'Bank Payment', async () => {
                try {
                    if (window.BPModule && window.BPModule.init) await window.BPModule.init();
                    const bpRes = await fetch(`api/bank_payments.php?action=get&serial_no=${sn}&company_id=${companyId}`);
                    if (bpRes.ok) {
                        const bpData = await bpRes.json();
                        if (bpData && !bpData.error && window.BPModule && window.BPModule.loadData) window.BPModule.loadData(bpData);
                    }
                } catch (e) { console.error(e); }
            }, 'Bank Payment', true, true);
        } else if (row.doc_type === 'CPV') {
            window.openModularPopup('Navigation/Purchases/cash_payments.html', 'fa-money-bill-wave', 'Cash Payment', async () => {
                try {
                    if (window.CPModule && window.CPModule.init) await window.CPModule.init();
                    const cpRes = await fetch(`api/cash_payments.php?action=get&serial_no=${sn}&company_id=${companyId}`);
                    if (cpRes.ok) {
                        const cpData = await cpRes.json();
                        if (cpData && !cpData.error && window.CPModule && window.CPModule.loadData) window.CPModule.loadData(cpData);
                    }
                } catch (e) { console.error(e); }
            }, 'Cash Payment', true, true);
        } else if (row.doc_type === 'JV') {
            window.openModularPopup('Navigation/Accounts/general_journal_voucher.html', 'fa-book', 'Journal Voucher', async () => {
                try {
                    if (window.GJModule && window.GJModule.init) await window.GJModule.init();
                    const jvRes = await fetch(`api/general_journal_voucher.php?action=get&serial_no=${sn}&company_id=${companyId}`);
                    if (jvRes.ok) {
                        const jvData = await jvRes.json();
                        if (jvData && !jvData.error && window.GJModule && window.GJModule.loadData) window.GJModule.loadData(jvData);
                    }
                } catch (e) { console.error(e); }
            }, 'Journal Voucher', true, true);
        }
    },

    exportExcel: function() {
        if (!this.reportData || this.reportData.length === 0) {
            alert('No data to export.');
            return;
        }

        let csv = 'Date,Tran No.,Vendor,Cash / Bank,Cheque No.,Amount Paid,W.H.Tax,Flood Tax,Sales Tax,Advance Adj.,Discount\n';
        let tPaid = 0, tWht = 0, tFlood = 0, tSales = 0, tAdv = 0, tDisc = 0;

        this.reportData.forEach(row => {
            const paid = parseFloat(row.amount_paid) || 0;
            const wht = parseFloat(row.wh_tax) || 0;
            const flood = parseFloat(row.flood_tax) || 0;
            const stax = parseFloat(row.sales_tax) || 0;
            const adv = parseFloat(row.advance_adj) || 0;
            const disc = parseFloat(row.discount) || 0;

            tPaid += paid; tWht += wht; tFlood += flood;
            tSales += stax; tAdv += adv; tDisc += disc;

            const safeVendor = String(row.vendor_name || '').replace(/"/g, '""');
            const safeBank = String(row.cash_bank_name || '').replace(/"/g, '""');
            csv += `"${row.date_fmt || ''}","${row.tran_no || ''}","${safeVendor}","${safeBank}","${row.cheque_no || ''}",${paid.toFixed(2)},${wht.toFixed(2)},${flood.toFixed(2)},${stax.toFixed(2)},${adv.toFixed(2)},${disc.toFixed(2)}\n`;
        });

        csv += `,,,,"Totals",${tPaid.toFixed(2)},${tWht.toFixed(2)},${tFlood.toFixed(2)},${tSales.toFixed(2)},${tAdv.toFixed(2)},${tDisc.toFixed(2)}\n`;

        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
        const link = document.createElement('a');
        link.href = URL.createObjectURL(blob);
        link.download = `Payments_Report_${this.getLocalDateStr()}.csv`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    },

    printReport: async function() {
        if (!this.reportData || this.reportData.length === 0) {
            alert('No data to print.');
            return;
        }

        const session = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
        const companyId = window.selectedCompanyId || session.company_id || 1;
        const userName = session.name || session.username || 'User';
        const themePrimary = (getComputedStyle(document.documentElement).getPropertyValue('--theme-primary') || '').trim() || '#1F4E79';

        let companyInfo = { name: '', address: '', phone: '', email: '' };
        try {
            const res = await fetch(`api/admin.php?action=get_company&company_id=${companyId}&_cb=${Date.now()}`);
            if (res.ok) {
                const data = await res.json();
                if (data && !data.error) {
                    companyInfo = {
                        name:    (data.name    || '').trim(),
                        address: (data.address || '').trim(),
                        phone:   (data.phone   || '').trim(),
                        email:   (data.email   || '').trim(),
                    };
                }
            }
        } catch (e) { }

        const companyName = companyInfo.name || session.company_name || 'SOFTIFYX TECHNOLOGIES';
        const actualLogo = (typeof window.getCompanyLogo === 'function') ? window.getCompanyLogo() : ((typeof logoData !== 'undefined' && logoData) ? logoData : 'assets/logos/logo.png');
        const logoImg = `<img src="${actualLogo}" style="max-height:60px; display:inline-block;">`;

        let contactParts = [];
        if (companyInfo.address) contactParts.push(companyInfo.address);
        if (companyInfo.phone)   contactParts.push('Phone: ' + companyInfo.phone);
        if (companyInfo.email)   contactParts.push('Email: ' + companyInfo.email);
        const contactLine = contactParts.length > 0
            ? `<div style="font-size:11px; color:#555; margin-top:2px; font-weight:normal;">${this.escapeHtml(contactParts.join(' | '))}</div>`
            : '';

        let periodStr = 'All Dates';
        if (document.getElementById('payr_use_date').checked) {
            const f = document.getElementById('payr_date_from').value;
            const t = document.getElementById('payr_date_to').value;
            if (f || t) periodStr = `${f || 'Start'} to ${t || 'End'}`;
        }

        let tPaid = 0, tWht = 0, tFlood = 0, tSales = 0, tAdv = 0, tDisc = 0;
        const rowsHtml = this.reportData.map(row => {
            const paid = parseFloat(row.amount_paid) || 0;
            const wht = parseFloat(row.wh_tax) || 0;
            const flood = parseFloat(row.flood_tax) || 0;
            const stax = parseFloat(row.sales_tax) || 0;
            const adv = parseFloat(row.advance_adj) || 0;
            const disc = parseFloat(row.discount) || 0;

            tPaid += paid; tWht += wht; tFlood += flood;
            tSales += stax; tAdv += adv; tDisc += disc;

            return `
                <tr>
                    <td style="text-align:center;">${this.escapeHtml(row.date_fmt || '')}</td>
                    <td style="text-align:center;">${this.escapeHtml(row.tran_no || '')}</td>
                    <td style="text-align:left;">${this.escapeHtml(row.vendor_name || '')}</td>
                    <td style="text-align:left;">${this.escapeHtml(row.cash_bank_name || '')}</td>
                    <td style="text-align:center;">${this.escapeHtml(row.cheque_no || '')}</td>
                    <td style="text-align:right;">${this.formatNumber(paid)}</td>
                    <td style="text-align:right;">${this.formatNumber(wht)}</td>
                    <td style="text-align:right;">${this.formatNumber(flood)}</td>
                    <td style="text-align:right;">${this.formatNumber(stax)}</td>
                    <td style="text-align:right;">${this.formatNumber(adv)}</td>
                    <td style="text-align:right;">${this.formatNumber(disc)}</td>
                </tr>
            `;
        }).join('');

        const printWin = window.open('', '_blank');
        printWin.document.write(`
            <!DOCTYPE html>
            <html>
            <head>
                <title>Payments Reports</title>
                <style>
                    body { font-family: Arial, sans-serif; font-size: 9.5px; margin: 14px; }
                    @page { size: landscape; margin: 8mm; }
                    .hdr { display: flex; align-items: center; justify-content: space-between; margin-bottom: 8px; padding-bottom: 6px; border-bottom: 2px solid ${themePrimary}; }
                    .hdr-left { width: 110px; text-align: left; }
                    .hdr-center { flex: 1; text-align: center; }
                    .hdr-right { width: 110px; text-align: right; }
                    .hdr h1 { margin: 0; font-size: 16px; color: ${themePrimary}; }
                    .hdr h2 { margin: 4px 0 0; font-size: 12.5px; color: #444; }
                    table { width: 100%; border-collapse: collapse; margin-top: 8px; }
                    th, td { border: 1px solid #cbd5e1; padding: 3px 4px; }
                    th { background-color: ${themePrimary}; color: #ffffff; text-align: center; font-size: 9px; }
                    .tot-row { font-weight: bold; background-color: #f1f5f9; }
                </style>
            </head>
            <body>
                <div class="hdr">
                    <div class="hdr-left">${logoImg}</div>
                    <div class="hdr-center">
                        <h1>${this.escapeHtml(companyName)}</h1>
                        ${contactLine}
                        <h2>Payments Report</h2>
                        <div style="font-size:11px; color:#555; margin-top:2px;">Period: ${this.escapeHtml(periodStr)}</div>
                    </div>
                    <div class="hdr-right"></div>
                </div>
                <table>
                    <thead>
                        <tr>
                            <th>Date</th>
                            <th>Tran No.</th>
                            <th style="text-align:left;">Vendor</th>
                            <th style="text-align:left;">Cash / Bank</th>
                            <th>Cheque No.</th>
                            <th style="text-align:right;">Amount Paid</th>
                            <th style="text-align:right;">W.H.Tax</th>
                            <th style="text-align:right;">Flood Tax</th>
                            <th style="text-align:right;">Sales Tax</th>
                            <th style="text-align:right;">Advance Adj.</th>
                            <th style="text-align:right;">Discount</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${rowsHtml}
                    </tbody>
                    <tfoot>
                        <tr class="tot-row">
                            <td colspan="5" style="text-align:right;">Totals</td>
                            <td style="text-align:right;">${this.formatNumber(tPaid)}</td>
                            <td style="text-align:right;">${this.formatNumber(tWht)}</td>
                            <td style="text-align:right;">${this.formatNumber(tFlood)}</td>
                            <td style="text-align:right;">${this.formatNumber(tSales)}</td>
                            <td style="text-align:right;">${this.formatNumber(tAdv)}</td>
                            <td style="text-align:right;">${this.formatNumber(tDisc)}</td>
                        </tr>
                    </tfoot>
                </table>
                <div style="display:flex; justify-content:space-between; color:#777; font-size:9px; margin-top:14px; font-style:italic;">
                    <span>Printed by: ${this.escapeHtml(userName)}</span>
                    <span>Generated: ${new Date().toLocaleString()} | SoftifyX ERP</span>
                </div>
                <script>
                    window.onload = function() { window.print(); window.close(); }
                </script>
            </body>
            </html>
        `);
        printWin.document.close();
    },

    updateTotals: function(paid = 0, wht = 0, flood = 0, sales = 0, adv = 0, disc = 0) {
        const self = window.PaymentsReportsModule;
        document.getElementById('payr_tot_paid').textContent = self.formatNumber(paid);
        document.getElementById('payr_tot_wht').textContent = self.formatNumber(wht);
        document.getElementById('payr_tot_flood').textContent = self.formatNumber(flood);
        document.getElementById('payr_tot_sales').textContent = self.formatNumber(sales);
        document.getElementById('payr_tot_adv').textContent = self.formatNumber(adv);
        document.getElementById('payr_tot_disc').textContent = self.formatNumber(disc);
    },

    formatNumber: function(num) {
        return parseFloat(num || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    }
};

window.PurchaseActivityInvoiceWiseModule = {
    allVendors: [],
    allEmployees: [],
    mainData: [],
    detailData: [],
    currentDetails: [],
    selectedIndex: -1,
    selectedDetailIndex: -1,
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

    formatNumber: function(num) {
        return parseFloat(num || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    },

    formatDate: function(d) {
        if (!d) return '';
        const s = String(d).trim();
        const m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
        if (m) return `${m[3]}-${m[2]}-${m[1]}`;
        const dt = new Date(s);
        if (isNaN(dt.getTime())) return s;
        return dt.toLocaleDateString('en-GB').replace(/\//g, '-');
    },

    init: function() {
        const self = window.PurchaseActivityInvoiceWiseModule;
        const marker = document.getElementById('par_tbody');
        if (marker && marker.dataset.parBound === '1') return;
        if (marker) marker.dataset.parBound = '1';
        self.initialized = true;

        self.selectedIndex = -1;
        self.selectedDetailIndex = -1;
        self.mainData = [];
        self.detailData = [];
        self.currentDetails = [];
        document.getElementById('par_tbody').innerHTML = '';
        document.getElementById('par_detail_tbody').innerHTML = '';
        self.updateMainTotals();
        self.renderDetailGrid(null);

        self.initCustomDropdowns();

        // Bind Checkboxes
        document.getElementById('par_use_vendor_type').addEventListener('change', function() {
            self.setDropdownDisabled('par_vendor_type', !this.checked);
        });
        document.getElementById('par_use_vendor').addEventListener('change', function() {
            document.getElementById('par_vendor_code').disabled = !this.checked;
            document.getElementById('par_vendor_name').disabled = !this.checked;
            if (!this.checked) {
                document.getElementById('par_vendor_code').value = '';
                document.getElementById('par_vendor_name').value = '';
                document.getElementById('par_vendor_id').value = '';
                document.getElementById('par_vendor_suggest').style.display = 'none';
            } else {
                document.getElementById('par_vendor_code').focus();
            }
        });
        document.getElementById('par_use_employee').addEventListener('change', function() {
            self.setDropdownDisabled('par_employee', !this.checked);
        });
        document.getElementById('par_use_date').addEventListener('change', function() {
            document.getElementById('par_date_from').disabled = !this.checked;
            document.getElementById('par_date_to').disabled = !this.checked;
        });

        // Set local dates
        const today = self.getLocalDateStr();
        document.getElementById('par_date_from').value = today;
        document.getElementById('par_date_to').value = today;

        // Bind Action Buttons
        document.getElementById('par_display').addEventListener('click', () => self.fetchData());
        document.getElementById('par_excel').addEventListener('click', () => self.exportExcel());
        document.getElementById('par_print').addEventListener('click', () => self.printReport());

        // Main table delegation
        const mainTbody = document.getElementById('par_tbody');
        mainTbody.addEventListener('click', (e) => {
            const tr = e.target.closest('tr[data-index]');
            if (!tr) return;
            const idx = parseInt(tr.dataset.index, 10);
            if (!isNaN(idx)) self.selectMainRow(idx);
        });

        // Detail table delegation
        const detailTbody = document.getElementById('par_detail_tbody');
        detailTbody.addEventListener('click', (e) => {
            const tr = e.target.closest('tr[data-didx]');
            if (!tr) return;
            const idx = parseInt(tr.dataset.didx, 10);
            if (!isNaN(idx)) self.selectDetailRow(idx);
        });
        detailTbody.addEventListener('dblclick', (e) => {
            const tr = e.target.closest('tr[data-didx]');
            if (!tr) return;
            const idx = parseInt(tr.dataset.didx, 10);
            const row = self.currentDetails[idx];
            if (row) self.drillDown(row);
        });

        if (window._globalParKeydownBound) {
            window._globalParKeydownBound = false;
        }

        // Scoped keyboard navigation
        const rootEl = document.getElementById('par_root');
        if (rootEl) {
            rootEl.addEventListener('keydown', (e) => {
                if (e.target.closest('input, select, textarea, .par-dd-trigger')) return;
                const navKeys = ['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', 'Home', 'End', 'Enter'];
                if (!navKeys.includes(e.key)) return;
                if (!self.mainData || self.mainData.length === 0) return;

                e.preventDefault();
                e.stopPropagation();

                if (e.key === 'Enter') {
                    if (self.selectedIndex >= 0 && self.mainData[self.selectedIndex]) {
                        self.drillDown({ transaction_type: 'Purchase', voucher_no: self.mainData[self.selectedIndex].invoice_no });
                    }
                    return;
                }

                const container = document.getElementById('par_table_container');
                const firstRow = mainTbody.querySelector('tr[data-index]');
                const rowH = firstRow ? (firstRow.offsetHeight || 22) : 22;
                const pageStep = container ? Math.max(10, Math.floor(container.clientHeight / rowH) - 1) : 12;

                let targetIdx = self.selectedIndex;
                if (e.key === 'ArrowDown') targetIdx = self.selectedIndex < 0 ? 0 : Math.min(self.mainData.length - 1, self.selectedIndex + 1);
                else if (e.key === 'ArrowUp') targetIdx = self.selectedIndex < 0 ? 0 : Math.max(0, self.selectedIndex - 1);
                else if (e.key === 'PageDown') targetIdx = self.selectedIndex < 0 ? Math.min(self.mainData.length - 1, pageStep) : Math.min(self.mainData.length - 1, self.selectedIndex + pageStep);
                else if (e.key === 'PageUp') targetIdx = self.selectedIndex < 0 ? 0 : Math.max(0, self.selectedIndex - pageStep);
                else if (e.key === 'Home') targetIdx = 0;
                else if (e.key === 'End') targetIdx = self.mainData.length - 1;

                self.selectMainRow(targetIdx);
            });
        }

        // Load Lookups & Suggest
        self.loadDropdowns();
        self.setupVendorSuggest();
    },

    initCustomDropdowns: function() {
        const configs = [
            { ddId: 'par_vendor_type_dd', hiddenId: 'par_vendor_type', placeholder: 'All', defaultValue: 'all' },
            { ddId: 'par_employee_dd', hiddenId: 'par_employee', placeholder: 'Select Employee...', defaultValue: '' }
        ];

        configs.forEach(cfg => {
            const root = document.getElementById(cfg.ddId);
            if (!root) return;
            const trigger = root.querySelector('.par-dd-trigger');
            const search = root.querySelector('.par-dd-search');
            const list = root.querySelector('.par-dd-list');
            const hidden = document.getElementById(cfg.hiddenId);

            this.ddState[cfg.hiddenId] = {
                root, trigger, search, list, hidden,
                placeholder: cfg.placeholder,
                defaultValue: cfg.defaultValue,
                items: []
            };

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
                const visibleItems = Array.from(list.querySelectorAll('.par-dd-item'));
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
                const itemEl = e.target.closest('.par-dd-item');
                if (!itemEl) return;
                const val = itemEl.dataset.value ?? '';
                const label = itemEl.dataset.label || cfg.placeholder;
                hidden.value = val;
                trigger.textContent = label;
                root.classList.remove('open');
                this.renderDropdownList(cfg.hiddenId, '');
            });
        });

        if (!window._parDdGlobalClick) {
            window._parDdGlobalClick = true;
            document.addEventListener('click', (e) => {
                if (!e.target.closest('.par-dd')) {
                    document.querySelectorAll('.par-dd.open').forEach(dd => dd.classList.remove('open'));
                }
            });
        }
    },

    closeAllDropdowns: function() {
        document.querySelectorAll('#par_root .par-dd.open').forEach(dd => dd.classList.remove('open'));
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

        let html = `<div class="par-dd-item${curVal === st.defaultValue ? ' selected' : ''}" data-value="${this.escapeHtml(st.defaultValue)}" data-label="${this.escapeHtml(st.placeholder)}">${this.escapeHtml(st.placeholder)}</div>`;
        for (let i = 0; i < filtered.length; i++) {
            const it = filtered[i];
            const sel = it.value === curVal ? ' selected' : '';
            html += `<div class="par-dd-item${sel}" data-value="${this.escapeHtml(it.value)}" data-label="${this.escapeHtml(it.label)}">${this.escapeHtml(it.label)}</div>`;
        }
        st.list.innerHTML = html;
    },

    loadDropdowns: async function() {
        const self = window.PurchaseActivityInvoiceWiseModule;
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
        self.populateCustomDropdown('par_vendor_type', vendorTypes, 'All', 'all');
        self.populateCustomDropdown('par_employee', employees, 'Select Employee...', '');
    },

    setupVendorSuggest: function() {
        const self = window.PurchaseActivityInvoiceWiseModule;
        const codeInput = document.getElementById('par_vendor_code');
        const nameInput = document.getElementById('par_vendor_name');
        const idInput = document.getElementById('par_vendor_id');
        const suggest = document.getElementById('par_vendor_suggest');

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

        if (!window._parDocClickBound) {
            window._parDocClickBound = true;
            document.addEventListener('click', (e) => {
                const c = document.getElementById('par_vendor_code');
                const n = document.getElementById('par_vendor_name');
                const s = document.getElementById('par_vendor_suggest');
                if (s && e.target !== c && e.target !== n && !s.contains(e.target)) {
                    s.style.display = 'none';
                }
            });
        }
    },

    fetchData: async function() {
        const self = window.PurchaseActivityInvoiceWiseModule;
        const companyId = window.selectedCompanyId || (JSON.parse(localStorage.getItem('softifyx_session') || '{}')).company_id || 1;
        const tbody = document.getElementById('par_tbody');

        tbody.innerHTML = '<tr><td colspan="13" style="text-align:center; padding:20px; color:#64748b;">Loading...</td></tr>';

        const useVendorType = document.getElementById('par_use_vendor_type').checked;
        const vendorTypeId = useVendorType ? document.getElementById('par_vendor_type').value : '';
        const useVendor = document.getElementById('par_use_vendor').checked;
        const vendorId = useVendor ? document.getElementById('par_vendor_id').value : '';
        const useEmployee = document.getElementById('par_use_employee').checked;
        const employeeId = useEmployee ? document.getElementById('par_employee').value : '';
        const useDate = document.getElementById('par_use_date').checked;
        const dateFrom = useDate ? document.getElementById('par_date_from').value : '';
        const dateTo = useDate ? document.getElementById('par_date_to').value : '';

        let url = `api/purchase_activity_invoice_wise.php?action=get_report_data&company_id=${companyId}`;
        if (useVendorType && vendorTypeId && vendorTypeId !== 'all') url += `&vendor_type_id=${encodeURIComponent(vendorTypeId)}`;
        if (vendorId) url += `&vendor_id=${encodeURIComponent(vendorId)}`;
        if (employeeId) url += `&employee_id=${encodeURIComponent(employeeId)}`;
        if (dateFrom) url += `&date_from=${encodeURIComponent(dateFrom)}`;
        if (dateTo) url += `&date_to=${encodeURIComponent(dateTo)}`;

        try {
            const res = await fetch(url);
            const data = await res.json();
            if (data.error) throw new Error(data.error);

            self.mainData = Array.isArray(data.main_grid) ? data.main_grid : [];
            self.detailData = Array.isArray(data.details) ? data.details : [];
            self.selectedIndex = -1;
            self.selectedDetailIndex = -1;
            self.renderMainGrid();
            self.renderDetailGrid(null);
        } catch (e) {
            console.error('Fetch error:', e);
            tbody.innerHTML = `<tr><td colspan="13" style="text-align:center; padding:20px; color:red;">Error loading data: ${self.escapeHtml(e.message)}</td></tr>`;
        }
    },

    renderMainGrid: function() {
        const tbody = document.getElementById('par_tbody');
        if (!this.mainData || this.mainData.length === 0) {
            tbody.innerHTML = '<tr><td colspan="13" style="text-align:center; padding:12px; color:#64748b;">No records found</td></tr>';
            this.updateMainTotals();
            return;
        }

        let totInv = 0, totPaid = 0, totRet = 0, totWht = 0, totFlood = 0, totSales = 0, totAdv = 0, totDisc = 0, totBal = 0;
        const rowsHtml = new Array(this.mainData.length);

        for (let idx = 0; idx < this.mainData.length; idx++) {
            const row = this.mainData[idx];
            const inv = parseFloat(row.invoice_amount) || 0;
            const paid = parseFloat(row.amt_paid) || 0;
            const ret = parseFloat(row.pur_returns) || 0;
            const wht = parseFloat(row.wh_tax) || 0;
            const flood = parseFloat(row.flood_tax) || 0;
            const sales = parseFloat(row.sales_tax) || 0;
            const adv = parseFloat(row.adv_adj) || 0;
            const disc = parseFloat(row.discount) || 0;
            const bal = parseFloat(row.balance_amt) || 0;

            totInv += inv; totPaid += paid; totRet += ret; totWht += wht;
            totFlood += flood; totSales += sales; totAdv += adv; totDisc += disc; totBal += bal;

            rowsHtml[idx] = `
                <tr data-index="${idx}">
                    <td style="text-align: center;"><span class="par-row-pointer"></span></td>
                    <td style="text-align: center;">${this.escapeHtml(row.invoice_no || '')}</td>
                    <td style="text-align: center;">${this.formatDate(row.invoice_date)}</td>
                    <td style="text-align: left;" title="${this.escapeHtml(row.vendor_name || '')}">${this.escapeHtml(row.vendor_name || '')}</td>
                    <td style="text-align: right;">${this.formatNumber(inv)}</td>
                    <td style="text-align: right;">${this.formatNumber(paid)}</td>
                    <td style="text-align: right;">${this.formatNumber(ret)}</td>
                    <td style="text-align: right;">${this.formatNumber(wht)}</td>
                    <td style="text-align: right;">${this.formatNumber(flood)}</td>
                    <td style="text-align: right;">${this.formatNumber(sales)}</td>
                    <td style="text-align: right;">${this.formatNumber(adv)}</td>
                    <td style="text-align: right;">${this.formatNumber(disc)}</td>
                    <td style="text-align: right;">${this.formatNumber(bal)}</td>
                </tr>
            `;
        }

        tbody.innerHTML = rowsHtml.join('');
        this.updateMainTotals(totInv, totPaid, totRet, totWht, totFlood, totSales, totAdv, totDisc, totBal);
    },

    updateMainTotals: function(inv = 0, paid = 0, ret = 0, wht = 0, flood = 0, sales = 0, adv = 0, disc = 0, bal = 0) {
        document.getElementById('par_tot_inv').textContent = this.formatNumber(inv);
        document.getElementById('par_tot_paid').textContent = this.formatNumber(paid);
        document.getElementById('par_tot_ret').textContent = this.formatNumber(ret);
        document.getElementById('par_tot_wht').textContent = this.formatNumber(wht);
        document.getElementById('par_tot_flood').textContent = this.formatNumber(flood);
        document.getElementById('par_tot_sales').textContent = this.formatNumber(sales);
        document.getElementById('par_tot_adv').textContent = this.formatNumber(adv);
        document.getElementById('par_tot_disc').textContent = this.formatNumber(disc);
        document.getElementById('par_tot_bal').textContent = this.formatNumber(bal);
    },

    selectMainRow: function(index) {
        const tbody = document.getElementById('par_tbody');
        if (!tbody) return;
        const prev = tbody.querySelector('tr.selected');
        if (prev) prev.classList.remove('selected');
        const target = tbody.querySelector(`tr[data-index="${index}"]`);
        if (target) {
            target.classList.add('selected');
            this.selectedIndex = index;
            target.scrollIntoView({ block: 'nearest' });
            const rootEl = document.getElementById('par_root');
            if (rootEl && document.activeElement !== rootEl) rootEl.focus({ preventScroll: true });
        }
        const row = this.mainData[index];
        if (row) this.renderDetailGrid(row.id);
    },

    selectDetailRow: function(index) {
        const tbody = document.getElementById('par_detail_tbody');
        if (!tbody) return;
        const prev = tbody.querySelector('tr.selected');
        if (prev) prev.classList.remove('selected');
        const target = tbody.querySelector(`tr[data-didx="${index}"]`);
        if (target) {
            target.classList.add('selected');
            this.selectedDetailIndex = index;
        }
    },

    renderDetailGrid: function(invoiceId) {
        const tbody = document.getElementById('par_detail_tbody');
        let totInv = 0, totPaid = 0, totRet = 0, totWht = 0, totFlood = 0, totSales = 0, totAdv = 0, totDisc = 0;

        if (!invoiceId) {
            this.currentDetails = [];
            tbody.innerHTML = '';
        } else {
            this.currentDetails = this.detailData.filter(d => d.id == invoiceId);
            if (this.currentDetails.length === 0) {
                tbody.innerHTML = '<tr><td colspan="12" style="text-align:center; padding:10px; color:#64748b;">No details found</td></tr>';
            } else {
                const rowsHtml = new Array(this.currentDetails.length);
                for (let idx = 0; idx < this.currentDetails.length; idx++) {
                    const row = this.currentDetails[idx];
                    const inv = parseFloat(row.invoice_amount) || 0;
                    const paid = parseFloat(row.amt_paid) || 0;
                    const ret = parseFloat(row.pur_returns) || 0;
                    const wht = parseFloat(row.wh_tax) || 0;
                    const flood = parseFloat(row.flood_tax) || 0;
                    const sales = parseFloat(row.sales_tax) || 0;
                    const adv = parseFloat(row.adv_adj) || 0;
                    const disc = parseFloat(row.discount) || 0;

                    totInv += inv; totPaid += paid; totRet += ret; totWht += wht;
                    totFlood += flood; totSales += sales; totAdv += adv; totDisc += disc;

                    rowsHtml[idx] = `
                        <tr data-didx="${idx}">
                            <td style="text-align: center;"><span class="par-row-pointer"></span></td>
                            <td style="text-align: left;">${this.escapeHtml(row.transaction_type || '')}</td>
                            <td style="text-align: center;">${this.escapeHtml(row.voucher_no || '')}</td>
                            <td style="text-align: center;">${this.formatDate(row.date)}</td>
                            <td style="text-align: right;">${this.formatNumber(inv)}</td>
                            <td style="text-align: right;">${this.formatNumber(paid)}</td>
                            <td style="text-align: right;">${this.formatNumber(ret)}</td>
                            <td style="text-align: right;">${this.formatNumber(wht)}</td>
                            <td style="text-align: right;">${this.formatNumber(flood)}</td>
                            <td style="text-align: right;">${this.formatNumber(sales)}</td>
                            <td style="text-align: right;">${this.formatNumber(adv)}</td>
                            <td style="text-align: right;">${this.formatNumber(disc)}</td>
                        </tr>
                    `;
                }
                tbody.innerHTML = rowsHtml.join('');
            }
        }

        document.getElementById('par_det_tot_inv').textContent = this.formatNumber(totInv);
        document.getElementById('par_det_tot_paid').textContent = this.formatNumber(totPaid);
        document.getElementById('par_det_tot_ret').textContent = this.formatNumber(totRet);
        document.getElementById('par_det_tot_wht').textContent = this.formatNumber(totWht);
        document.getElementById('par_det_tot_flood').textContent = this.formatNumber(totFlood);
        document.getElementById('par_det_tot_sales').textContent = this.formatNumber(totSales);
        document.getElementById('par_det_tot_adv').textContent = this.formatNumber(totAdv);
        document.getElementById('par_det_tot_disc').textContent = this.formatNumber(totDisc);
    },

    drillDown: function(row) {
        if (!row) return;
        const docType = row.transaction_type;
        const sn = parseInt(row.voucher_no, 10);
        const session = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
        const companyId = window.selectedCompanyId || session.company_id || 1;

        if (docType === 'Purchase') {
            window.openModularPopup('Navigation/Purchases/purchase_invoice.html', 'fa-file-invoice-dollar', 'Purchase Invoice', async () => {
                try {
                    if (window.PIModule && window.PIModule.init) await window.PIModule.init();
                    const res = await fetch(`api/purchases.php?action=get_invoice&serial_no=${sn}&company_id=${companyId}`);
                    if (res.ok) {
                        const d = await res.json();
                        if (d && !d.error && window.PIModule && window.PIModule.loadInvoiceData) window.PIModule.loadInvoiceData(d);
                    }
                } catch (e) { console.error(e); }
            }, 'Purchase Invoice', true, true);
        } else if (docType === 'Purchase Return') {
            window.openModularPopup('Navigation/Purchases/purchase_return.html', 'fa-undo', 'Purchase Return', async () => {
                try {
                    if (window.PRetModule && window.PRetModule.init) await window.PRetModule.init();
                    const res = await fetch(`api/purchases.php?action=get_return&serial_no=${sn}&company_id=${companyId}`);
                    if (res.ok) {
                        const d = await res.json();
                        if (d && !d.error && window.PRetModule && window.PRetModule.loadReturnData) window.PRetModule.loadReturnData(d);
                    }
                } catch (e) { console.error(e); }
            }, 'Purchase Return', true, true);
        } else if (docType === 'Cash Payment') {
            window.openModularPopup('Navigation/Purchases/cash_payments.html', 'fa-money-bill-wave', 'Cash Payments', async () => {
                try {
                    if (window.CPModule && window.CPModule.init) await window.CPModule.init();
                    const res = await fetch(`api/cash_payments.php?action=get&serial_no=${sn}&company_id=${companyId}`);
                    if (res.ok) {
                        const d = await res.json();
                        if (d && !d.error && window.CPModule && window.CPModule.loadData) window.CPModule.loadData(d);
                    }
                } catch (e) { console.error(e); }
            }, 'Cash Payments', true, true);
        } else if (docType === 'Bank Payment') {
            window.openModularPopup('Navigation/Purchases/bank_payments.html', 'fa-university', 'Bank Payments', async () => {
                try {
                    if (window.BPModule && window.BPModule.init) await window.BPModule.init();
                    const res = await fetch(`api/bank_payments.php?action=get&serial_no=${sn}&company_id=${companyId}`);
                    if (res.ok) {
                        const d = await res.json();
                        if (d && !d.error && window.BPModule && window.BPModule.loadData) window.BPModule.loadData(d);
                    }
                } catch (e) { console.error(e); }
            }, 'Bank Payments', true, true);
        }
    },

    exportExcel: function() {
        if (!this.mainData || this.mainData.length === 0) {
            alert('No data to export.');
            return;
        }

        let csv = 'Invoice No.,Invoice Date,Vendor,Invoice Amount,Amt. Paid,Pur. Returns,W.H.Tax,Flood Tax,Sales Tax,Adv. Adj.,Discount,Balance Amt.\n';
        let tInv = 0, tPaid = 0, tRet = 0, tWht = 0, tFlood = 0, tSales = 0, tAdv = 0, tDisc = 0, tBal = 0;

        this.mainData.forEach(row => {
            const inv = parseFloat(row.invoice_amount) || 0;
            const paid = parseFloat(row.amt_paid) || 0;
            const ret = parseFloat(row.pur_returns) || 0;
            const wht = parseFloat(row.wh_tax) || 0;
            const flood = parseFloat(row.flood_tax) || 0;
            const sales = parseFloat(row.sales_tax) || 0;
            const adv = parseFloat(row.adv_adj) || 0;
            const disc = parseFloat(row.discount) || 0;
            const bal = parseFloat(row.balance_amt) || 0;

            tInv += inv; tPaid += paid; tRet += ret; tWht += wht;
            tFlood += flood; tSales += sales; tAdv += adv; tDisc += disc; tBal += bal;

            const safeVendor = String(row.vendor_name || '').replace(/"/g, '""');
            csv += `"${row.invoice_no || ''}","${this.formatDate(row.invoice_date)}","${safeVendor}",${inv.toFixed(2)},${paid.toFixed(2)},${ret.toFixed(2)},${wht.toFixed(2)},${flood.toFixed(2)},${sales.toFixed(2)},${adv.toFixed(2)},${disc.toFixed(2)},${bal.toFixed(2)}\n`;
        });

        csv += `,,"Totals",${tInv.toFixed(2)},${tPaid.toFixed(2)},${tRet.toFixed(2)},${tWht.toFixed(2)},${tFlood.toFixed(2)},${tSales.toFixed(2)},${tAdv.toFixed(2)},${tDisc.toFixed(2)},${tBal.toFixed(2)}\n`;

        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
        const link = document.createElement('a');
        link.href = URL.createObjectURL(blob);
        link.download = `Purchase_Activity_Invoice_Wise_${this.getLocalDateStr()}.csv`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    },

    printReport: async function() {
        if (!this.mainData || this.mainData.length === 0) {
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
        if (document.getElementById('par_use_date').checked) {
            const f = document.getElementById('par_date_from').value;
            const t = document.getElementById('par_date_to').value;
            if (f || t) periodStr = `${f || 'Start'} to ${t || 'End'}`;
        }

        let tInv = 0, tPaid = 0, tRet = 0, tWht = 0, tFlood = 0, tSales = 0, tAdv = 0, tDisc = 0, tBal = 0;
        const rowsHtml = this.mainData.map(row => {
            const inv = parseFloat(row.invoice_amount) || 0;
            const paid = parseFloat(row.amt_paid) || 0;
            const ret = parseFloat(row.pur_returns) || 0;
            const wht = parseFloat(row.wh_tax) || 0;
            const flood = parseFloat(row.flood_tax) || 0;
            const sales = parseFloat(row.sales_tax) || 0;
            const adv = parseFloat(row.adv_adj) || 0;
            const disc = parseFloat(row.discount) || 0;
            const bal = parseFloat(row.balance_amt) || 0;

            tInv += inv; tPaid += paid; tRet += ret; tWht += wht;
            tFlood += flood; tSales += sales; tAdv += adv; tDisc += disc; tBal += bal;

            return `
                <tr>
                    <td style="text-align:center;">${this.escapeHtml(row.invoice_no || '')}</td>
                    <td style="text-align:center;">${this.formatDate(row.invoice_date)}</td>
                    <td style="text-align:left;">${this.escapeHtml(row.vendor_name || '')}</td>
                    <td style="text-align:right;">${this.formatNumber(inv)}</td>
                    <td style="text-align:right;">${this.formatNumber(paid)}</td>
                    <td style="text-align:right;">${this.formatNumber(ret)}</td>
                    <td style="text-align:right;">${this.formatNumber(wht)}</td>
                    <td style="text-align:right;">${this.formatNumber(flood)}</td>
                    <td style="text-align:right;">${this.formatNumber(sales)}</td>
                    <td style="text-align:right;">${this.formatNumber(adv)}</td>
                    <td style="text-align:right;">${this.formatNumber(disc)}</td>
                    <td style="text-align:right;">${this.formatNumber(bal)}</td>
                </tr>
            `;
        }).join('');

        const printWin = window.open('', '_blank');
        printWin.document.write(`
            <!DOCTYPE html>
            <html>
            <head>
                <title>Purchase Activity Report - Invoice Wise</title>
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
                        <h2>Purchase Activity Report - Invoice Wise</h2>
                        <div style="font-size:11px; color:#555; margin-top:2px;">Period: ${this.escapeHtml(periodStr)}</div>
                    </div>
                    <div class="hdr-right"></div>
                </div>
                <table>
                    <thead>
                        <tr>
                            <th>Invoice No.</th>
                            <th>Invoice Date</th>
                            <th style="text-align:left;">Vendor</th>
                            <th style="text-align:right;">Invoice Amt.</th>
                            <th style="text-align:right;">Amt. Paid</th>
                            <th style="text-align:right;">Pur. Returns</th>
                            <th style="text-align:right;">W.H.Tax</th>
                            <th style="text-align:right;">Flood Tax</th>
                            <th style="text-align:right;">Sales Tax</th>
                            <th style="text-align:right;">Adv. Adj.</th>
                            <th style="text-align:right;">Discount</th>
                            <th style="text-align:right;">Balance Amt.</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${rowsHtml}
                    </tbody>
                    <tfoot>
                        <tr class="tot-row">
                            <td colspan="3" style="text-align:right;">Totals</td>
                            <td style="text-align:right;">${this.formatNumber(tInv)}</td>
                            <td style="text-align:right;">${this.formatNumber(tPaid)}</td>
                            <td style="text-align:right;">${this.formatNumber(tRet)}</td>
                            <td style="text-align:right;">${this.formatNumber(tWht)}</td>
                            <td style="text-align:right;">${this.formatNumber(tFlood)}</td>
                            <td style="text-align:right;">${this.formatNumber(tSales)}</td>
                            <td style="text-align:right;">${this.formatNumber(tAdv)}</td>
                            <td style="text-align:right;">${this.formatNumber(tDisc)}</td>
                            <td style="text-align:right;">${this.formatNumber(tBal)}</td>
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
    }
};

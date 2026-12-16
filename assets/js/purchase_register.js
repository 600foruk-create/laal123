window.PurchaseRegisterReport = {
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
        const self = window.PurchaseRegisterReport;
        const marker = document.getElementById('pr_tbody');
        if (marker && marker.dataset.prBound === '1') return;
        if (marker) marker.dataset.prBound = '1';
        self.initialized = true;

        self.selectedIndex = -1;
        self.reportData = [];
        document.getElementById('pr_tbody').innerHTML = '';
        self.updateTotals();

        self.initCustomDropdowns();

        // Bind Checkboxes
        document.getElementById('pr_use_vendor_type').addEventListener('change', function() {
            self.setDropdownDisabled('pr_vendor_type', !this.checked);
        });
        document.getElementById('pr_use_vendor').addEventListener('change', function() {
            document.getElementById('pr_vendor_code').disabled = !this.checked;
            document.getElementById('pr_vendor_name').disabled = !this.checked;
            if (!this.checked) {
                document.getElementById('pr_vendor_code').value = '';
                document.getElementById('pr_vendor_name').value = '';
                document.getElementById('pr_vendor_id').value = '';
                document.getElementById('pr_vendor_suggest').style.display = 'none';
            } else {
                document.getElementById('pr_vendor_code').focus();
            }
        });
        document.getElementById('pr_use_employee').addEventListener('change', function() {
            self.setDropdownDisabled('pr_employee', !this.checked);
        });
        document.getElementById('pr_use_date').addEventListener('change', function() {
            document.getElementById('pr_date_from').disabled = !this.checked;
            document.getElementById('pr_date_to').disabled = !this.checked;
        });

        // Bind Action Buttons & Tax Filter Radios
        document.getElementById('pr_btn_display').addEventListener('click', () => self.fetchRegister());
        document.getElementById('pr_btn_excel').addEventListener('click', () => self.exportExcel());
        document.getElementById('pr_btn_print').addEventListener('click', () => self.printReport());

        document.querySelectorAll('#pr_root input[name="pr_tax_filter"]').forEach(r => {
            r.addEventListener('change', () => self.fetchRegister());
        });

        // Table delegated click & dblclick
        const tbody = document.getElementById('pr_tbody');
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
            if (row) self.openPurchaseInvoice(row);
        });

        // Clean up any legacy global keydown flag
        if (window._globalPrKeydownBound) {
            window._globalPrKeydownBound = false;
        }

        // Wrapper-scoped keyboard navigation
        const rootEl = document.getElementById('pr_root');
        if (rootEl) {
            rootEl.addEventListener('keydown', (e) => {
                if (e.target.closest('input, select, textarea, .pr-dd-trigger')) return;
                const navKeys = ['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', 'Home', 'End', 'Enter'];
                if (!navKeys.includes(e.key)) return;
                if (!self.reportData || self.reportData.length === 0) return;

                e.preventDefault();
                e.stopPropagation();

                if (e.key === 'Enter') {
                    if (self.selectedIndex >= 0 && self.reportData[self.selectedIndex]) {
                        self.openPurchaseInvoice(self.reportData[self.selectedIndex]);
                    }
                    return;
                }

                const container = document.getElementById('pr_table_container');
                const firstRow = tbody.querySelector('tr[data-index]');
                const rowH = firstRow ? (firstRow.offsetHeight || 22) : 22;
                const pageStep = container ? Math.max(10, Math.floor(container.clientHeight / rowH) - 1) : 12;

                let targetIdx = self.selectedIndex;
                if (e.key === 'ArrowDown') {
                    targetIdx = self.selectedIndex < 0 ? 0 : Math.min(self.reportData.length - 1, self.selectedIndex + 1);
                } else if (e.key === 'ArrowUp') {
                    targetIdx = self.selectedIndex < 0 ? 0 : Math.max(0, self.selectedIndex - 1);
                } else if (e.key === 'PageDown') {
                    targetIdx = self.selectedIndex < 0 ? Math.min(self.reportData.length - 1, pageStep) : Math.min(self.reportData.length - 1, self.selectedIndex + pageStep);
                } else if (e.key === 'PageUp') {
                    targetIdx = self.selectedIndex < 0 ? 0 : Math.max(0, self.selectedIndex - pageStep);
                } else if (e.key === 'Home') {
                    targetIdx = 0;
                } else if (e.key === 'End') {
                    targetIdx = self.reportData.length - 1;
                }

                self.selectRow(targetIdx);
            });
        }

        // Load Lookups & Suggest
        self.loadDropdowns();
        self.setupVendorSuggest();

        // Set local dates
        const today = self.getLocalDateStr();
        document.getElementById('pr_date_from').value = today;
        document.getElementById('pr_date_to').value = today;
    },

    initCustomDropdowns: function() {
        const configs = [
            { ddId: 'pr_vendor_type_dd', hiddenId: 'pr_vendor_type', placeholder: 'All', defaultValue: 'all' },
            { ddId: 'pr_employee_dd', hiddenId: 'pr_employee', placeholder: 'Select Employee...', defaultValue: '' }
        ];

        configs.forEach(cfg => {
            const root = document.getElementById(cfg.ddId);
            if (!root) return;
            const trigger = root.querySelector('.pr-dd-trigger');
            const search = root.querySelector('.pr-dd-search');
            const list = root.querySelector('.pr-dd-list');
            const hidden = document.getElementById(cfg.hiddenId);

            this.ddState[cfg.hiddenId] = {
                root,
                trigger,
                search,
                list,
                hidden,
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
                const visibleItems = Array.from(list.querySelectorAll('.pr-dd-item'));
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
                const itemEl = e.target.closest('.pr-dd-item');
                if (!itemEl) return;
                const val = itemEl.dataset.value ?? '';
                const label = itemEl.dataset.label || cfg.placeholder;
                hidden.value = val;
                trigger.textContent = label;
                root.classList.remove('open');
                this.renderDropdownList(cfg.hiddenId, '');
            });
        });

        if (!window._prDdGlobalClick) {
            window._prDdGlobalClick = true;
            document.addEventListener('click', (e) => {
                if (!e.target.closest('.pr-dd')) {
                    document.querySelectorAll('.pr-dd.open').forEach(dd => dd.classList.remove('open'));
                }
            });
        }
    },

    closeAllDropdowns: function() {
        document.querySelectorAll('#pr_root .pr-dd.open').forEach(dd => dd.classList.remove('open'));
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
        const filtered = q
            ? st.items.filter(it => it.label.toLowerCase().includes(q))
            : st.items;

        let html = `<div class="pr-dd-item${curVal === st.defaultValue ? ' selected' : ''}" data-value="${this.escapeHtml(st.defaultValue)}" data-label="${this.escapeHtml(st.placeholder)}">${this.escapeHtml(st.placeholder)}</div>`;
        for (let i = 0; i < filtered.length; i++) {
            const it = filtered[i];
            const sel = it.value === curVal ? ' selected' : '';
            html += `<div class="pr-dd-item${sel}" data-value="${this.escapeHtml(it.value)}" data-label="${this.escapeHtml(it.label)}">${this.escapeHtml(it.label)}</div>`;
        }
        st.list.innerHTML = html;
    },

    loadDropdowns: async function() {
        const self = window.PurchaseRegisterReport;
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
            safeJson(`api/purchase_register.php?action=get_vendor_categories&company_id=${companyId}`),
            safeJson(`api/maintain.php?action=get_employees&company_id=${companyId}`)
        ]);

        self.allVendors = vendors;
        self.allEmployees = employees;
        self.populateCustomDropdown('pr_vendor_type', vendorTypes, 'All', 'all');
        self.populateCustomDropdown('pr_employee', employees, 'Select Employee...', '');
    },

    setupVendorSuggest: function() {
        const self = window.PurchaseRegisterReport;
        const codeInput = document.getElementById('pr_vendor_code');
        const nameInput = document.getElementById('pr_vendor_name');
        const idInput = document.getElementById('pr_vendor_id');
        const suggest = document.getElementById('pr_vendor_suggest');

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

        codeInput.addEventListener('input', (e) => {
            idInput.value = '';
            showSuggestions(e.target.value);
        });
        nameInput.addEventListener('input', (e) => {
            idInput.value = '';
            showSuggestions(e.target.value);
        });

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

        if (!window._prDocClickBound) {
            window._prDocClickBound = true;
            document.addEventListener('click', (e) => {
                const c = document.getElementById('pr_vendor_code');
                const n = document.getElementById('pr_vendor_name');
                const s = document.getElementById('pr_vendor_suggest');
                if (s && e.target !== c && e.target !== n && !s.contains(e.target)) {
                    s.style.display = 'none';
                }
            });
        }
    },

    fetchRegister: async function() {
        const self = window.PurchaseRegisterReport;
        const companyId = window.selectedCompanyId || (JSON.parse(localStorage.getItem('softifyx_session') || '{}')).company_id || 1;
        const tbody = document.getElementById('pr_tbody');

        tbody.innerHTML = '<tr><td colspan="13" style="text-align:center; padding:20px; color:#64748b;">Loading...</td></tr>';

        const taxFilterEl = document.querySelector('#pr_root input[name="pr_tax_filter"]:checked');
        const taxFilter = taxFilterEl ? taxFilterEl.value : 'all';

        const useVendorType = document.getElementById('pr_use_vendor_type').checked;
        const vendorTypeId = useVendorType ? document.getElementById('pr_vendor_type').value : '';

        const useVendor = document.getElementById('pr_use_vendor').checked;
        const vendorId = useVendor ? document.getElementById('pr_vendor_id').value : '';

        const useEmployee = document.getElementById('pr_use_employee').checked;
        const employeeId = useEmployee ? document.getElementById('pr_employee').value : '';

        const useDate = document.getElementById('pr_use_date').checked;
        const dateFrom = useDate ? document.getElementById('pr_date_from').value : '';
        const dateTo = useDate ? document.getElementById('pr_date_to').value : '';

        let url = `api/purchase_register.php?action=get_purchase_register&company_id=${companyId}&tax_filter=${encodeURIComponent(taxFilter)}`;
        if (useVendorType && vendorTypeId && vendorTypeId !== 'all') url += `&vendor_type_id=${encodeURIComponent(vendorTypeId)}`;
        if (vendorId) url += `&vendor_id=${encodeURIComponent(vendorId)}`;
        if (employeeId) url += `&employee_id=${encodeURIComponent(employeeId)}`;
        if (dateFrom) url += `&date_from=${encodeURIComponent(dateFrom)}`;
        if (dateTo) url += `&date_to=${encodeURIComponent(dateTo)}`;

        try {
            const res = await fetch(url);
            const data = await res.json();
            if (data.error) throw new Error(data.error);

            self.reportData = Array.isArray(data) ? data : [];
            self.selectedIndex = -1;

            if (self.reportData.length === 0) {
                tbody.innerHTML = '<tr><td colspan="13" style="text-align:center; padding:20px; color:#64748b;">No records found.</td></tr>';
                self.updateTotals();
                return;
            }

            let tQty = 0, tExcl = 0, tSales = 0, tFurther = 0, tIncl = 0;
            const rowsHtml = new Array(self.reportData.length);

            for (let index = 0; index < self.reportData.length; index++) {
                const row = self.reportData[index];
                const qty = parseFloat(row.quantity) || 0;
                const rate = parseFloat(row.rate) || 0;
                const excl = parseFloat(row.amount_excl_tax) || 0;
                const stax = parseFloat(row.sales_tax) || 0;
                const ftax = parseFloat(row.further_tax) || 0;
                const incl = parseFloat(row.amount_incl_tax) || 0;

                tQty += qty; tExcl += excl; tSales += stax; tFurther += ftax; tIncl += incl;

                rowsHtml[index] = `
                    <tr data-index="${index}" data-serial="${self.escapeHtml(row.invoice_no)}">
                        <td style="text-align: center;"><span class="pr-row-pointer"></span></td>
                        <td>${self.escapeHtml(row.invoice_no)}</td>
                        <td>${self.escapeHtml(row.invoice_date)}</td>
                        <td title="${self.escapeHtml(row.vendor_name || '')}">${self.escapeHtml(row.vendor_name || '')}</td>
                        <td>${self.escapeHtml(row.item_code || '')}</td>
                        <td title="${self.escapeHtml(row.item_name || '')}">${self.escapeHtml(row.item_name || '')}</td>
                        <td style="text-align:right;">${self.formatNumber(qty)}</td>
                        <td style="text-align:center;">${self.escapeHtml(row.unit || '')}</td>
                        <td style="text-align:right;">${self.formatNumber(rate)}</td>
                        <td style="text-align:right;">${self.formatNumber(excl)}</td>
                        <td style="text-align:right;">${self.formatNumber(stax)}</td>
                        <td style="text-align:right;">${self.formatNumber(ftax)}</td>
                        <td style="text-align:right;">${self.formatNumber(incl)}</td>
                    </tr>
                `;
            }

            tbody.innerHTML = rowsHtml.join('');
            self.updateTotals(tQty, tExcl, tSales, tFurther, tIncl);
        } catch (e) {
            console.error('Fetch error:', e);
            tbody.innerHTML = `<tr><td colspan="13" style="text-align:center; padding:20px; color:red;">Error loading data: ${self.escapeHtml(e.message)}</td></tr>`;
            self.updateTotals();
        }
    },

    selectRow: function(index) {
        const tbody = document.getElementById('pr_tbody');
        if (!tbody) return;
        const prev = tbody.querySelector('tr.selected');
        if (prev) prev.classList.remove('selected');
        const target = tbody.querySelector(`tr[data-index="${index}"]`);
        if (target) {
            target.classList.add('selected');
            this.selectedIndex = index;
            target.scrollIntoView({ block: 'nearest' });
            const rootEl = document.getElementById('pr_root');
            if (rootEl && document.activeElement !== rootEl) {
                rootEl.focus({ preventScroll: true });
            }
        }
    },

    openPurchaseInvoice: function(row) {
        if (!row) return;
        const companyId = window.selectedCompanyId || (JSON.parse(localStorage.getItem('softifyx_session') || '{}')).company_id || 1;
        const sn = parseInt(row.invoice_no, 10);
        const invUrl = row.id
            ? `api/purchases.php?action=get_invoice&id=${row.id}&company_id=${companyId}`
            : `api/purchases.php?action=get_invoice&serial_no=${sn}&company_id=${companyId}`;
        const initCb = async () => {
            try {
                if (window.PIModule && window.PIModule.init) await window.PIModule.init();
                const invoiceRes = await fetch(invUrl);
                if (invoiceRes.ok) {
                    const invData = await invoiceRes.json();
                    if (invData && !invData.error && window.PIModule && window.PIModule.loadInvoiceData) {
                        window.PIModule.loadInvoiceData(invData);
                    }
                }
            } catch (e) {
                console.error('Error auto-loading Purchase Invoice:', e);
            }
        };
        window.openModularPopup('Navigation/Purchases/purchase_invoice.html', 'fa-file-invoice-dollar', 'Purchase Invoice', initCb, 'Purchase Invoice', true, true);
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
        if (document.getElementById('pr_use_date').checked) {
            const f = document.getElementById('pr_date_from').value;
            const t = document.getElementById('pr_date_to').value;
            if (f || t) periodStr = `${f || 'Start'} to ${t || 'End'}`;
        }

        let tQty = 0, tExcl = 0, tSales = 0, tFurther = 0, tIncl = 0;
        const rowsHtml = this.reportData.map(row => {
            const qty = parseFloat(row.quantity) || 0;
            const excl = parseFloat(row.amount_excl_tax) || 0;
            const stax = parseFloat(row.sales_tax) || 0;
            const ftax = parseFloat(row.further_tax) || 0;
            const incl = parseFloat(row.amount_incl_tax) || 0;

            tQty += qty; tExcl += excl; tSales += stax; tFurther += ftax; tIncl += incl;

            return `
                <tr>
                    <td style="text-align:center;">${this.escapeHtml(row.invoice_no)}</td>
                    <td style="text-align:center;">${this.escapeHtml(row.invoice_date)}</td>
                    <td style="text-align:left;">${this.escapeHtml(row.vendor_name || '')}</td>
                    <td style="text-align:center;">${this.escapeHtml(row.item_code || '')}</td>
                    <td style="text-align:left;">${this.escapeHtml(row.item_name || '')}</td>
                    <td style="text-align:right;">${this.formatNumber(qty)}</td>
                    <td style="text-align:center;">${this.escapeHtml(row.unit || '')}</td>
                    <td style="text-align:right;">${this.formatNumber(row.rate)}</td>
                    <td style="text-align:right;">${this.formatNumber(excl)}</td>
                    <td style="text-align:right;">${this.formatNumber(stax)}</td>
                    <td style="text-align:right;">${this.formatNumber(ftax)}</td>
                    <td style="text-align:right;">${this.formatNumber(incl)}</td>
                </tr>
            `;
        }).join('');

        const printWin = window.open('', '_blank');
        printWin.document.write(`
            <!DOCTYPE html>
            <html>
            <head>
                <title>Purchase Register</title>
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
                        <h2>Purchase Register</h2>
                        <div style="font-size:11px; color:#555; margin-top:2px;">Period: ${this.escapeHtml(periodStr)}</div>
                    </div>
                    <div class="hdr-right"></div>
                </div>
                <table>
                    <thead>
                        <tr>
                            <th>Invoice No.</th>
                            <th>Date</th>
                            <th style="text-align:left;">Vendor</th>
                            <th>Item Code</th>
                            <th style="text-align:left;">Item Name</th>
                            <th style="text-align:right;">Quantity</th>
                            <th>Unit</th>
                            <th style="text-align:right;">Rate</th>
                            <th style="text-align:right;">Amt Exc. Tax</th>
                            <th style="text-align:right;">Sales Tax</th>
                            <th style="text-align:right;">Further Tax</th>
                            <th style="text-align:right;">Amt Inc. Tax</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${rowsHtml}
                    </tbody>
                    <tfoot>
                        <tr class="tot-row">
                            <td colspan="5" style="text-align:right;">TOTALS</td>
                            <td style="text-align:right;">${this.formatNumber(tQty)}</td>
                            <td></td>
                            <td></td>
                            <td style="text-align:right;">${this.formatNumber(tExcl)}</td>
                            <td style="text-align:right;">${this.formatNumber(tSales)}</td>
                            <td style="text-align:right;">${this.formatNumber(tFurther)}</td>
                            <td style="text-align:right;">${this.formatNumber(tIncl)}</td>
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

    exportExcel: function() {
        if (!this.reportData || this.reportData.length === 0) {
            alert('No data to export.');
            return;
        }

        let csv = 'Invoice No.,Date,Vendor,Item Code,Item Name,Quantity,Unit,Rate,Amt Exc. Tax,Sales Tax,Further Tax,Amt Inc. Tax\n';
        let tQty = 0, tExcl = 0, tSales = 0, tFurther = 0, tIncl = 0;

        this.reportData.forEach(row => {
            const qty = parseFloat(row.quantity) || 0;
            const excl = parseFloat(row.amount_excl_tax) || 0;
            const stax = parseFloat(row.sales_tax) || 0;
            const ftax = parseFloat(row.further_tax) || 0;
            const incl = parseFloat(row.amount_incl_tax) || 0;

            tQty += qty; tExcl += excl; tSales += stax; tFurther += ftax; tIncl += incl;

            const safeVendor = String(row.vendor_name || '').replace(/"/g, '""');
            const safeItem = String(row.item_name || '').replace(/"/g, '""');
            csv += `"${row.invoice_no || ''}","${row.invoice_date || ''}","${safeVendor}","${row.item_code || ''}","${safeItem}",${qty.toFixed(2)},"${row.unit || ''}",${parseFloat(row.rate || 0).toFixed(2)},${excl.toFixed(2)},${stax.toFixed(2)},${ftax.toFixed(2)},${incl.toFixed(2)}\n`;
        });

        csv += `,,,,"Totals",${tQty.toFixed(2)},,,${tExcl.toFixed(2)},${tSales.toFixed(2)},${tFurther.toFixed(2)},${tIncl.toFixed(2)}\n`;

        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
        const link = document.createElement('a');
        link.href = URL.createObjectURL(blob);
        link.download = `Purchase_Register_${this.getLocalDateStr()}.csv`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    },

    updateTotals: function(qty = 0, excl = 0, sales = 0, further = 0, incl = 0) {
        const self = window.PurchaseRegisterReport;
        document.getElementById('pr_tot_qty').textContent = self.formatNumber(qty);
        document.getElementById('pr_tot_excl').textContent = self.formatNumber(excl);
        document.getElementById('pr_tot_sales_tax').textContent = self.formatNumber(sales);
        document.getElementById('pr_tot_further').textContent = self.formatNumber(further);
        document.getElementById('pr_tot_incl').textContent = self.formatNumber(incl);
    },

    formatNumber: function(num) {
        return parseFloat(num || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    }
};

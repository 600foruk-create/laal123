window.PurchaseSummaryReport = {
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
        const self = window.PurchaseSummaryReport;
        const marker = document.getElementById('ps_tbody');
        if (marker && marker.dataset.psBound === '1') return;
        if (marker) marker.dataset.psBound = '1';
        self.initialized = true;

        self.selectedIndex = -1;
        self.reportData = [];
        document.getElementById('ps_tbody').innerHTML = '';
        self.updateTotals();

        self.initCustomDropdowns();

        // Bind Checkboxes
        document.getElementById('ps_use_vendor_type').addEventListener('change', function() {
            self.setDropdownDisabled('ps_vendor_type', !this.checked);
        });
        document.getElementById('ps_use_vendor').addEventListener('change', function() {
            document.getElementById('ps_vendor_code').disabled = !this.checked;
            document.getElementById('ps_vendor_name').disabled = !this.checked;
            if (!this.checked) {
                document.getElementById('ps_vendor_code').value = '';
                document.getElementById('ps_vendor_name').value = '';
                document.getElementById('ps_vendor_id').value = '';
                document.getElementById('ps_vendor_suggest').style.display = 'none';
            } else {
                document.getElementById('ps_vendor_code').focus();
            }
        });
        document.getElementById('ps_use_employee').addEventListener('change', function() {
            self.setDropdownDisabled('ps_employee', !this.checked);
        });
        document.getElementById('ps_use_date').addEventListener('change', function() {
            document.getElementById('ps_date_from').disabled = !this.checked;
            document.getElementById('ps_date_to').disabled = !this.checked;
        });

        // Bind Action Buttons & Tax Radios
        document.getElementById('ps_btn_display').addEventListener('click', () => self.fetchSummary());
        document.getElementById('ps_btn_excel').addEventListener('click', () => self.exportExcel());
        document.getElementById('ps_btn_print').addEventListener('click', () => self.printReport());

        document.querySelectorAll('#ps_root input[name="ps_tax_filter"]').forEach(r => {
            r.addEventListener('change', () => self.fetchSummary());
        });

        // Table delegated click & dblclick
        const tbody = document.getElementById('ps_tbody');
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

        // Clean up any legacy global keydown listener
        if (window._globalPsKeydownBound) {
            window._globalPsKeydownBound = false;
        }

        // Wrapper-scoped keyboard navigation
        const rootEl = document.getElementById('ps_root');
        if (rootEl) {
            rootEl.addEventListener('keydown', (e) => {
                if (e.target.closest('input, select, textarea, .ps-dd-trigger')) return;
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

                const container = document.getElementById('ps_table_container');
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
        document.getElementById('ps_date_from').value = today;
        document.getElementById('ps_date_to').value = today;
    },

    initCustomDropdowns: function() {
        const configs = [
            { ddId: 'ps_vendor_type_dd', hiddenId: 'ps_vendor_type', placeholder: 'All', defaultValue: 'all' },
            { ddId: 'ps_employee_dd', hiddenId: 'ps_employee', placeholder: 'Select Employee...', defaultValue: '' }
        ];

        configs.forEach(cfg => {
            const root = document.getElementById(cfg.ddId);
            if (!root) return;
            const trigger = root.querySelector('.ps-dd-trigger');
            const search = root.querySelector('.ps-dd-search');
            const list = root.querySelector('.ps-dd-list');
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
                const visibleItems = Array.from(list.querySelectorAll('.ps-dd-item'));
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
                const itemEl = e.target.closest('.ps-dd-item');
                if (!itemEl) return;
                const val = itemEl.dataset.value ?? '';
                const label = itemEl.dataset.label || cfg.placeholder;
                hidden.value = val;
                trigger.textContent = label;
                root.classList.remove('open');
                this.renderDropdownList(cfg.hiddenId, '');
            });
        });

        if (!window._psDdGlobalClick) {
            window._psDdGlobalClick = true;
            document.addEventListener('click', (e) => {
                if (!e.target.closest('.ps-dd')) {
                    document.querySelectorAll('.ps-dd.open').forEach(dd => dd.classList.remove('open'));
                }
            });
        }
    },

    closeAllDropdowns: function() {
        document.querySelectorAll('#ps_root .ps-dd.open').forEach(dd => dd.classList.remove('open'));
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

        let html = `<div class="ps-dd-item${curVal === st.defaultValue ? ' selected' : ''}" data-value="${this.escapeHtml(st.defaultValue)}" data-label="${this.escapeHtml(st.placeholder)}">${this.escapeHtml(st.placeholder)}</div>`;
        for (let i = 0; i < filtered.length; i++) {
            const it = filtered[i];
            const sel = it.value === curVal ? ' selected' : '';
            html += `<div class="ps-dd-item${sel}" data-value="${this.escapeHtml(it.value)}" data-label="${this.escapeHtml(it.label)}">${this.escapeHtml(it.label)}</div>`;
        }
        st.list.innerHTML = html;
    },

    loadDropdowns: async function() {
        const self = window.PurchaseSummaryReport;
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
            safeJson(`api/purchase_summary.php?action=get_vendor_categories&company_id=${companyId}`),
            safeJson(`api/maintain.php?action=get_employees&company_id=${companyId}`)
        ]);

        self.allVendors = vendors;
        self.allEmployees = employees;
        self.populateCustomDropdown('ps_vendor_type', vendorTypes, 'All', 'all');
        self.populateCustomDropdown('ps_employee', employees, 'Select Employee...', '');
    },

    setupVendorSuggest: function() {
        const self = window.PurchaseSummaryReport;
        const codeInput = document.getElementById('ps_vendor_code');
        const nameInput = document.getElementById('ps_vendor_name');
        const idInput = document.getElementById('ps_vendor_id');
        const suggest = document.getElementById('ps_vendor_suggest');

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

        if (!window._psDocClickBound) {
            window._psDocClickBound = true;
            document.addEventListener('click', (e) => {
                const c = document.getElementById('ps_vendor_code');
                const n = document.getElementById('ps_vendor_name');
                const s = document.getElementById('ps_vendor_suggest');
                if (s && e.target !== c && e.target !== n && !s.contains(e.target)) {
                    s.style.display = 'none';
                }
            });
        }
    },

    fetchSummary: async function() {
        const self = window.PurchaseSummaryReport;
        const companyId = window.selectedCompanyId || (JSON.parse(localStorage.getItem('softifyx_session') || '{}')).company_id || 1;
        const tbody = document.getElementById('ps_tbody');

        tbody.innerHTML = '<tr><td colspan="11" style="text-align:center; padding:20px; color:#64748b;">Loading...</td></tr>';

        const taxFilterEl = document.querySelector('#ps_root input[name="ps_tax_filter"]:checked');
        const taxFilter = taxFilterEl ? taxFilterEl.value : 'all';

        const useVendorType = document.getElementById('ps_use_vendor_type').checked;
        const vendorTypeId = useVendorType ? document.getElementById('ps_vendor_type').value : '';

        const useVendor = document.getElementById('ps_use_vendor').checked;
        const vendorId = useVendor ? document.getElementById('ps_vendor_id').value : '';

        const useEmployee = document.getElementById('ps_use_employee').checked;
        const employeeId = useEmployee ? document.getElementById('ps_employee').value : '';

        const useDate = document.getElementById('ps_use_date').checked;
        const dateFrom = useDate ? document.getElementById('ps_date_from').value : '';
        const dateTo = useDate ? document.getElementById('ps_date_to').value : '';

        let url = `api/purchase_summary.php?action=get_purchase_summary&company_id=${companyId}&tax_filter=${encodeURIComponent(taxFilter)}`;
        if (useVendorType && vendorTypeId && vendorTypeId !== 'all') url += `&vendor_type_id=${encodeURIComponent(vendorTypeId)}`;
        if (vendorId) url += `&vendor_id=${encodeURIComponent(vendorId)}`;
        if (employeeId) url += `&employee_id=${encodeURIComponent(employeeId)}`;
        if (dateFrom) url += `&date_from=${encodeURIComponent(dateFrom)}`;
        if (dateTo) url += `&date_to=${encodeURIComponent(dateTo)}`;

        if (self._fetchController) {
            self._fetchController.abort();
        }
        self._fetchController = new AbortController();

        try {
            const res = await fetch(url, { signal: self._fetchController.signal });
            const data = await res.json();
            if (data.error) throw new Error(data.error);

            self.reportData = Array.isArray(data) ? data : [];
            self.selectedIndex = -1;
            self.renderMainGrid();
        } catch (e) {
            if (e.name === 'AbortError') return;
            console.error('Fetch error:', e);
            tbody.innerHTML = `<tr><td colspan="11" style="text-align:center; padding:20px; color:red;">Error loading data: ${self.escapeHtml(e.message)}</td></tr>`;
            self.updateTotals();
        }
    },

    toggleFilterBox: function() {
        const grid = document.getElementById('ps_filter_cols');
        const btn = document.getElementById('ps_toggle_filters_btn');
        if (!grid || !btn) return;
        const isHidden = (grid.style.display === 'none');
        grid.style.display = isHidden ? '' : 'none';
        btn.innerHTML = isHidden
            ? '<i class="fas fa-chevron-up"></i><span>Hide Filters</span>'
            : '<i class="fas fa-chevron-down"></i><span>Show Filters</span>';
    },

    toggleGroup: function(groupKey) {
        const tbody = document.getElementById('ps_tbody');
        if (!tbody) return;
        const hdr = tbody.querySelector(`tr.ps-group-row[data-group-key="${CSS.escape(groupKey)}"]`);
        if (!hdr) return;
        const nextCollapsed = hdr.dataset.collapsed !== '1';
        hdr.dataset.collapsed = nextCollapsed ? '1' : '0';
        const icon = hdr.querySelector('.ps-grp-icon');
        if (icon) icon.className = `fas ${nextCollapsed ? 'fa-chevron-right' : 'fa-chevron-down'} ps-grp-icon`;
        tbody.querySelectorAll(`tr[data-parent-group="${CSS.escape(groupKey)}"]`).forEach(r => {
            r.style.display = nextCollapsed ? 'none' : '';
        });
    },

    toggleAllGroups: function(expand) {
        const tbody = document.getElementById('ps_tbody');
        if (!tbody) return;
        tbody.querySelectorAll('tr.ps-group-row').forEach(hdr => {
            hdr.dataset.collapsed = expand ? '0' : '1';
            const icon = hdr.querySelector('.ps-grp-icon');
            if (icon) icon.className = `fas ${expand ? 'fa-chevron-down' : 'fa-chevron-right'} ps-grp-icon`;
        });
        tbody.querySelectorAll('tr[data-parent-group]').forEach(r => {
            r.style.display = expand ? '' : 'none';
        });
    },

    renderMainGrid: function() {
        const self = window.PurchaseSummaryReport;
        const tbody = document.getElementById('ps_tbody');
        if (!tbody) return;

        const groupBy = document.getElementById('ps_group_by')?.value || 'none';
        const quickQ = (document.getElementById('ps_quick_search')?.value || '').trim().toLowerCase();
        const btnExp = document.getElementById('ps_btn_expand_all');
        const btnCol = document.getElementById('ps_btn_collapse_all');
        if (btnExp) btnExp.style.display = (groupBy !== 'none') ? 'inline-block' : 'none';
        if (btnCol) btnCol.style.display = (groupBy !== 'none') ? 'inline-block' : 'none';

        const filteredRows = [];
        for (let index = 0; index < self.reportData.length; index++) {
            const row = self.reportData[index];
            const invStr = String(row.invoice_no || '');
            const vendStr = String(row.vendor_name || '');
            if (quickQ && !invStr.toLowerCase().includes(quickQ) && !vendStr.toLowerCase().includes(quickQ)) {
                continue;
            }
            filteredRows.push({ index, row });
        }

        if (filteredRows.length === 0) {
            tbody.innerHTML = '<tr><td colspan="11" style="text-align:center; padding:20px; color:#64748b;">No records found.</td></tr>';
            self.updateTotals();
            return;
        }

        let tAmt = 0, tDisc = 0, tExcl = 0, tSales = 0, tFurther = 0, tCarr = 0, tIncl = 0;
        const buildRowHtml = ({ index, row }, parentAttr = '') => {
            const amt = parseFloat(row.amount) || 0;
            const disc = parseFloat(row.discount) || 0;
            const excl = parseFloat(row.amount_excl_tax) || 0;
            const stax = parseFloat(row.sales_tax) || 0;
            const ftax = parseFloat(row.further_tax) || 0;
            const carr = parseFloat(row.carriage_freight) || 0;
            const incl = parseFloat(row.amount_incl_tax) || 0;

            tAmt += amt; tDisc += disc; tExcl += excl;
            tSales += stax; tFurther += ftax; tCarr += carr; tIncl += incl;

            return `
                <tr data-index="${index}" data-serial="${self.escapeHtml(row.invoice_no)}" ${parentAttr}>
                    <td style="text-align: center;"><span class="ps-row-pointer"></span></td>
                    <td>${self.escapeHtml(row.invoice_no)}</td>
                    <td>${self.escapeHtml(row.invoice_date)}</td>
                    <td title="${self.escapeHtml(row.vendor_name || '')}">${self.escapeHtml(row.vendor_name || '')}</td>
                    <td style="text-align:right;">${self.formatNumber(amt)}</td>
                    <td style="text-align:right;">${self.formatNumber(disc)}</td>
                    <td style="text-align:right;">${self.formatNumber(excl)}</td>
                    <td style="text-align:right;">${self.formatNumber(stax)}</td>
                    <td style="text-align:right;">${self.formatNumber(ftax)}</td>
                    <td style="text-align:right;">${self.formatNumber(carr)}</td>
                    <td style="text-align:right;">${self.formatNumber(incl)}</td>
                </tr>
            `;
        };

        if (groupBy === 'none') {
            tbody.innerHTML = filteredRows.map(it => buildRowHtml(it)).join('');
        } else {
            const groups = new Map();
            filteredRows.forEach(it => {
                const key = (groupBy === 'vendor')
                    ? (String(it.row.vendor_name || '') || 'Unknown Vendor')
                    : (String(it.row.invoice_date || '') || 'No Date');
                if (!groups.has(key)) groups.set(key, []);
                groups.get(key).push(it);
            });

            const outHtml = [];
            groups.forEach((items, key) => {
                let gAmt = 0, gDisc = 0, gExcl = 0, gSales = 0, gFurther = 0, gCarr = 0, gIncl = 0;
                const childrenHtml = items.map(it => {
                    gAmt += parseFloat(it.row.amount) || 0;
                    gDisc += parseFloat(it.row.discount) || 0;
                    gExcl += parseFloat(it.row.amount_excl_tax) || 0;
                    gSales += parseFloat(it.row.sales_tax) || 0;
                    gFurther += parseFloat(it.row.further_tax) || 0;
                    gCarr += parseFloat(it.row.carriage_freight) || 0;
                    gIncl += parseFloat(it.row.amount_incl_tax) || 0;
                    return buildRowHtml(it, `data-parent-group="${self.escapeHtml(key)}"`);
                }).join('');

                outHtml.push(`
                    <tr class="ps-group-row" data-group-key="${self.escapeHtml(key)}" data-collapsed="0" onclick="window.PurchaseSummaryReport.toggleGroup(this.dataset.groupKey)">
                        <td style="text-align:center;"><i class="fas fa-chevron-down ps-grp-icon" style="font-size:10px; color:var(--theme-primary,#1F4E79);"></i></td>
                        <td colspan="3" style="padding:5px 8px;">${self.escapeHtml(key)} <span style="background:#dbeafe; color:#1e40af; font-size:10px; padding:1px 6px; border-radius:10px; margin-left:6px;">${items.length} Inv</span></td>
                        <td style="text-align:right;">${self.formatNumber(gAmt)}</td>
                        <td style="text-align:right;">${self.formatNumber(gDisc)}</td>
                        <td style="text-align:right;">${self.formatNumber(gExcl)}</td>
                        <td style="text-align:right;">${self.formatNumber(gSales)}</td>
                        <td style="text-align:right;">${self.formatNumber(gFurther)}</td>
                        <td style="text-align:right;">${self.formatNumber(gCarr)}</td>
                        <td style="text-align:right;">${self.formatNumber(gIncl)}</td>
                    </tr>
                    ${childrenHtml}
                `);
            });
            tbody.innerHTML = outHtml.join('');
        }

        self.updateTotals(tAmt, tDisc, tExcl, tSales, tFurther, tCarr, tIncl, filteredRows.length);
    },

    selectRow: function(index) {
        const tbody = document.getElementById('ps_tbody');
        if (!tbody) return;
        const prev = tbody.querySelector('tr.selected');
        if (prev) prev.classList.remove('selected');
        const target = tbody.querySelector(`tr[data-index="${index}"]`);
        if (target) {
            target.classList.add('selected');
            this.selectedIndex = index;
            target.scrollIntoView({ block: 'nearest' });
            const rootEl = document.getElementById('ps_root');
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
        if (document.getElementById('ps_use_date').checked) {
            const f = document.getElementById('ps_date_from').value;
            const t = document.getElementById('ps_date_to').value;
            if (f || t) periodStr = `${f || 'Start'} to ${t || 'End'}`;
        }

        let tAmt = 0, tDisc = 0, tExcl = 0, tSales = 0, tFurther = 0, tCarr = 0, tIncl = 0;
        const rowsHtml = this.reportData.map(row => {
            const amt = parseFloat(row.amount) || 0;
            const disc = parseFloat(row.discount) || 0;
            const excl = parseFloat(row.amount_excl_tax) || 0;
            const stax = parseFloat(row.sales_tax) || 0;
            const ftax = parseFloat(row.further_tax) || 0;
            const carr = parseFloat(row.carriage_freight) || 0;
            const incl = parseFloat(row.amount_incl_tax) || 0;

            tAmt += amt; tDisc += disc; tExcl += excl;
            tSales += stax; tFurther += ftax; tCarr += carr; tIncl += incl;

            return `
                <tr>
                    <td style="text-align:center;">${this.escapeHtml(row.invoice_no)}</td>
                    <td style="text-align:center;">${this.escapeHtml(row.invoice_date)}</td>
                    <td style="text-align:left;">${this.escapeHtml(row.vendor_name || '')}</td>
                    <td style="text-align:right;">${this.formatNumber(amt)}</td>
                    <td style="text-align:right;">${this.formatNumber(disc)}</td>
                    <td style="text-align:right;">${this.formatNumber(excl)}</td>
                    <td style="text-align:right;">${this.formatNumber(stax)}</td>
                    <td style="text-align:right;">${this.formatNumber(ftax)}</td>
                    <td style="text-align:right;">${this.formatNumber(carr)}</td>
                    <td style="text-align:right;">${this.formatNumber(incl)}</td>
                </tr>
            `;
        }).join('');

        const printWin = window.open('', '_blank');
        printWin.document.write(`
            <!DOCTYPE html>
            <html>
            <head>
                <title>Purchase Summary</title>
                <style>
                    body { font-family: Arial, sans-serif; font-size: 10px; margin: 14px; }
                    @page { size: landscape; margin: 8mm; }
                    .hdr { display: flex; align-items: center; justify-content: space-between; margin-bottom: 8px; padding-bottom: 6px; border-bottom: 2px solid ${themePrimary}; }
                    .hdr-left { width: 110px; text-align: left; }
                    .hdr-center { flex: 1; text-align: center; }
                    .hdr-right { width: 110px; text-align: right; }
                    .hdr h1 { margin: 0; font-size: 16px; color: ${themePrimary}; }
                    .hdr h2 { margin: 4px 0 0; font-size: 12.5px; color: #444; }
                    table { width: 100%; border-collapse: collapse; margin-top: 8px; }
                    th, td { border: 1px solid #cbd5e1; padding: 3px 4px; }
                    th { background-color: ${themePrimary}; color: #ffffff; text-align: center; font-size: 9.5px; }
                    .tot-row { font-weight: bold; background-color: #f1f5f9; }
                </style>
            </head>
            <body>
                <div class="hdr">
                    <div class="hdr-left">${logoImg}</div>
                    <div class="hdr-center">
                        <h1>${this.escapeHtml(companyName)}</h1>
                        ${contactLine}
                        <h2>Purchase Summary</h2>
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
                            <th style="text-align:right;">Amount</th>
                            <th style="text-align:right;">Discount</th>
                            <th style="text-align:right;">Amount Excl. Tax</th>
                            <th style="text-align:right;">Sales Tax</th>
                            <th style="text-align:right;">Further Tax</th>
                            <th style="text-align:right;">Carriage / Fr.</th>
                            <th style="text-align:right;">Amount Incl. Tax</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${rowsHtml}
                    </tbody>
                    <tfoot>
                        <tr class="tot-row">
                            <td colspan="3" style="text-align:right;">TOTALS</td>
                            <td style="text-align:right;">${this.formatNumber(tAmt)}</td>
                            <td style="text-align:right;">${this.formatNumber(tDisc)}</td>
                            <td style="text-align:right;">${this.formatNumber(tExcl)}</td>
                            <td style="text-align:right;">${this.formatNumber(tSales)}</td>
                            <td style="text-align:right;">${this.formatNumber(tFurther)}</td>
                            <td style="text-align:right;">${this.formatNumber(tCarr)}</td>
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

        let csv = 'Invoice No.,Date,Vendor,Amount,Discount,Amount Excl. Tax,Sales Tax,Further Tax,Carriage / Fr.,Amount Incl. Tax\n';
        let tAmt = 0, tDisc = 0, tExcl = 0, tSales = 0, tFurther = 0, tCarr = 0, tIncl = 0;

        this.reportData.forEach(row => {
            const amt = parseFloat(row.amount) || 0;
            const disc = parseFloat(row.discount) || 0;
            const excl = parseFloat(row.amount_excl_tax) || 0;
            const stax = parseFloat(row.sales_tax) || 0;
            const ftax = parseFloat(row.further_tax) || 0;
            const carr = parseFloat(row.carriage_freight) || 0;
            const incl = parseFloat(row.amount_incl_tax) || 0;

            tAmt += amt; tDisc += disc; tExcl += excl;
            tSales += stax; tFurther += ftax; tCarr += carr; tIncl += incl;

            const safeVendor = String(row.vendor_name || '').replace(/"/g, '""');
            csv += `"${row.invoice_no || ''}","${row.invoice_date || ''}","${safeVendor}",${amt.toFixed(2)},${disc.toFixed(2)},${excl.toFixed(2)},${stax.toFixed(2)},${ftax.toFixed(2)},${carr.toFixed(2)},${incl.toFixed(2)}\n`;
        });

        csv += `,,"Totals",${tAmt.toFixed(2)},${tDisc.toFixed(2)},${tExcl.toFixed(2)},${tSales.toFixed(2)},${tFurther.toFixed(2)},${tCarr.toFixed(2)},${tIncl.toFixed(2)}\n`;

        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
        const link = document.createElement('a');
        link.href = URL.createObjectURL(blob);
        link.download = `Purchase_Summary_${this.getLocalDateStr()}.csv`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    },

    updateTotals: function(amt = 0, disc = 0, excl = 0, sales = 0, further = 0, carr = 0, incl = 0, count = 0) {
        const self = window.PurchaseSummaryReport;
        document.getElementById('ps_tot_amount').textContent = self.formatNumber(amt);
        document.getElementById('ps_tot_discount').textContent = self.formatNumber(disc);
        document.getElementById('ps_tot_excl').textContent = self.formatNumber(excl);
        document.getElementById('ps_tot_sales_tax').textContent = self.formatNumber(sales);
        document.getElementById('ps_tot_further').textContent = self.formatNumber(further);
        document.getElementById('ps_tot_carriage').textContent = self.formatNumber(carr);
        document.getElementById('ps_tot_incl').textContent = self.formatNumber(incl);
        const kpiCnt = document.getElementById('ps_kpi_cnt');
        const kpiExcl = document.getElementById('ps_kpi_excl');
        const kpiStax = document.getElementById('ps_kpi_stax');
        const kpiIncl = document.getElementById('ps_kpi_incl');
        if (kpiCnt) kpiCnt.textContent = String(count || 0);
        if (kpiExcl) kpiExcl.textContent = self.formatNumber(excl);
        if (kpiStax) kpiStax.textContent = self.formatNumber(sales);
        if (kpiIncl) kpiIncl.textContent = self.formatNumber(incl);
    },

    formatNumber: function(num) {
        return parseFloat(num || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    }
};

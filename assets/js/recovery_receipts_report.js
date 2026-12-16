window.RecoveryReceiptsReport = {
    companyId: window.selectedCompanyId || (JSON.parse(localStorage.getItem('softifyx_session') || '{}')).company_id || 1,
    isInitialized: false,
    reportData: [],
    customers: [],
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
        const marker = document.getElementById('rrr_btn_display');
        if (marker && marker.dataset.rrrBound === '1') return;
        if (marker) marker.dataset.rrrBound = '1';

        this.companyId = window.selectedCompanyId || (JSON.parse(localStorage.getItem('softifyx_session') || '{}')).company_id || 1;
        this.initCustomDropdowns();
        this.bindEvents();
        this.loadDropdowns();
        this.setupCustomerSuggest();

        const today = this.getLocalDateStr();
        document.getElementById('rrr_date_from').value = today;
        document.getElementById('rrr_date_to').value = today;

        this.isInitialized = true;
    },

    initCustomDropdowns: function() {
        const configs = [
            { ddId: 'rrr_cust_type_dd', hiddenId: 'rrr_cust_type', placeholder: 'Select Customer Type...' },
            { ddId: 'rrr_main_region_dd', hiddenId: 'rrr_main_region', placeholder: 'Select Main Region...', onChange: (val) => this.loadSubRegions(val) },
            { ddId: 'rrr_sub_region_dd', hiddenId: 'rrr_sub_region', placeholder: 'Select Sub Region...' },
            { ddId: 'rrr_emp_dd', hiddenId: 'rrr_emp', placeholder: 'Select Employee...' }
        ];

        configs.forEach(cfg => {
            const root = document.getElementById(cfg.ddId);
            if (!root) return;
            const trigger = root.querySelector('.rrr-dd-trigger');
            const search = root.querySelector('.rrr-dd-search');
            const list = root.querySelector('.rrr-dd-list');
            const hidden = document.getElementById(cfg.hiddenId);

            this.ddState[cfg.hiddenId] = {
                root,
                trigger,
                search,
                list,
                hidden,
                placeholder: cfg.placeholder,
                items: [],
                onChange: cfg.onChange || null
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
                    if (!root.classList.contains('open')) {
                        trigger.click();
                    }
                }
            });

            search.addEventListener('input', () => {
                this.renderDropdownList(cfg.hiddenId, search.value);
            });

            search.addEventListener('keydown', (e) => {
                const visibleItems = Array.from(list.querySelectorAll('.rrr-dd-item'));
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
                const itemEl = e.target.closest('.rrr-dd-item');
                if (!itemEl) return;
                const val = itemEl.dataset.value || '';
                const label = itemEl.dataset.label || cfg.placeholder;
                hidden.value = val;
                trigger.textContent = label;
                root.classList.remove('open');
                this.renderDropdownList(cfg.hiddenId, '');
                if (cfg.onChange) cfg.onChange(val);
            });
        });

        if (!window._rrrDdGlobalClick) {
            window._rrrDdGlobalClick = true;
            document.addEventListener('click', (e) => {
                if (!e.target.closest('.rrr-dd')) {
                    document.querySelectorAll('.rrr-dd.open').forEach(dd => dd.classList.remove('open'));
                }
            });
        }
    },

    closeAllDropdowns: function() {
        document.querySelectorAll('#rrr_root .rrr-dd.open').forEach(dd => dd.classList.remove('open'));
    },

    setDropdownDisabled: function(hiddenId, disabled) {
        const st = this.ddState[hiddenId];
        if (!st) return;
        st.root.classList.toggle('disabled', !!disabled);
        if (disabled) {
            st.root.classList.remove('open');
        }
    },

    populateCustomDropdown: function(hiddenId, items, defaultText) {
        const st = this.ddState[hiddenId];
        if (!st) return;
        st.placeholder = defaultText || st.placeholder;
        st.items = Array.isArray(items) ? items.map(item => ({
            value: String(item.id ?? ''),
            label: String(item.name || item.code || item.description || item.sub_id || '')
        })) : [];
        st.hidden.value = '';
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

        let html = `<div class="rrr-dd-item${curVal === '' ? ' selected' : ''}" data-value="" data-label="${this.escapeHtml(st.placeholder)}">${this.escapeHtml(st.placeholder)}</div>`;
        for (let i = 0; i < filtered.length; i++) {
            const it = filtered[i];
            const sel = it.value === curVal ? ' selected' : '';
            html += `<div class="rrr-dd-item${sel}" data-value="${this.escapeHtml(it.value)}" data-label="${this.escapeHtml(it.label)}">${this.escapeHtml(it.label)}</div>`;
        }
        st.list.innerHTML = html;
    },

    bindEvents: function() {
        document.getElementById('rrr_use_cust_type').addEventListener('change', e => {
            this.setDropdownDisabled('rrr_cust_type', !e.target.checked);
        });
        document.getElementById('rrr_use_customer').addEventListener('change', e => {
            const codeInput = document.getElementById('rrr_customer_code');
            const nameInput = document.getElementById('rrr_customer_name');
            codeInput.disabled = !e.target.checked;
            nameInput.disabled = !e.target.checked;
            if (!e.target.checked) {
                codeInput.value = '';
                nameInput.value = '';
                document.getElementById('rrr_customer_id').value = '';
            }
        });
        document.getElementById('rrr_use_main_region').addEventListener('change', e => {
            this.setDropdownDisabled('rrr_main_region', !e.target.checked);
        });
        document.getElementById('rrr_use_sub_region').addEventListener('change', e => {
            this.setDropdownDisabled('rrr_sub_region', !e.target.checked);
        });
        document.getElementById('rrr_use_emp').addEventListener('change', e => {
            this.setDropdownDisabled('rrr_emp', !e.target.checked);
        });
        document.getElementById('rrr_use_date').addEventListener('change', e => {
            document.getElementById('rrr_date_from').disabled = !e.target.checked;
            document.getElementById('rrr_date_to').disabled = !e.target.checked;
        });

        // Action buttons
        document.getElementById('rrr_btn_display').addEventListener('click', () => this.fetchReport());
        document.getElementById('rrr_btn_excel').addEventListener('click', () => this.exportExcel());
        document.getElementById('rrr_btn_print').addEventListener('click', () => this.printReport());

        // Delegated table click & dblclick
        const tbody = document.getElementById('rrr_tbody');
        tbody.addEventListener('click', (e) => {
            const tr = e.target.closest('tr');
            if (!tr) return;
            this.selectRow(tr);
        });
        tbody.addEventListener('dblclick', (e) => {
            const tr = e.target.closest('tr');
            if (!tr) return;
            const idx = parseInt(tr.dataset.idx, 10);
            if (!isNaN(idx) && this.reportData[idx]) {
                this.drillDown(this.reportData[idx]);
            }
        });

        // Wrapper-scoped keyboard navigation (ArrowUp/Down, PageUp/Down, Home/End, Enter)
        const rootEl = document.getElementById('rrr_root');
        if (rootEl) {
            rootEl.addEventListener('keydown', (e) => {
                if (e.target.closest('input, select, textarea, .rrr-dd-trigger')) return;
                const navKeys = ['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', 'Home', 'End', 'Enter'];
                if (!navKeys.includes(e.key)) return;

                const rows = Array.from(tbody.querySelectorAll('tr'));
                if (!rows.length) return;
                e.preventDefault();
                e.stopPropagation();

                let curIdx = rows.findIndex(r => r.classList.contains('selected'));

                if (e.key === 'Enter') {
                    if (curIdx >= 0) {
                        const idx = parseInt(rows[curIdx].dataset.idx, 10);
                        if (!isNaN(idx) && this.reportData[idx]) {
                            this.drillDown(this.reportData[idx]);
                        }
                    }
                    return;
                }

                const container = document.getElementById('rrr_table_container');
                const rowH = rows[0] ? (rows[0].offsetHeight || 22) : 22;
                const pageStep = container ? Math.max(10, Math.floor(container.clientHeight / rowH) - 1) : 12;

                let targetIdx = curIdx;
                if (e.key === 'ArrowDown') {
                    targetIdx = curIdx < 0 ? 0 : Math.min(rows.length - 1, curIdx + 1);
                } else if (e.key === 'ArrowUp') {
                    targetIdx = curIdx < 0 ? 0 : Math.max(0, curIdx - 1);
                } else if (e.key === 'PageDown') {
                    targetIdx = curIdx < 0 ? Math.min(rows.length - 1, pageStep) : Math.min(rows.length - 1, curIdx + pageStep);
                } else if (e.key === 'PageUp') {
                    targetIdx = curIdx < 0 ? 0 : Math.max(0, curIdx - pageStep);
                } else if (e.key === 'Home') {
                    targetIdx = 0;
                } else if (e.key === 'End') {
                    targetIdx = rows.length - 1;
                }

                this.selectRow(rows[targetIdx]);
                rows[targetIdx].scrollIntoView({ block: 'nearest' });
            });
        }
    },

    selectRow: function(tr) {
        const tbody = document.getElementById('rrr_tbody');
        const prev = tbody.querySelector('tr.selected');
        if (prev) prev.classList.remove('selected');
        tr.classList.add('selected');
        const rootEl = document.getElementById('rrr_root');
        if (rootEl && document.activeElement !== rootEl) {
            rootEl.focus({ preventScroll: true });
        }
    },

    async loadDropdowns() {
        const safeJson = async (url) => {
            try {
                const res = await fetch(url);
                if (!res.ok) return [];
                const data = await res.json();
                return Array.isArray(data) ? data : [];
            } catch (e) {
                console.error('Lookup load error:', url, e);
                return [];
            }
        };

        const [customers, custTypes, regions, employees] = await Promise.all([
            safeJson(`api/maintain.php?action=get_all_customers&company_id=${this.companyId}`),
            safeJson(`api/maintain.php?action=get_customer_types&company_id=${this.companyId}`),
            safeJson(`api/maintain.php?action=get_regions&company_id=${this.companyId}`),
            safeJson(`api/maintain.php?action=get_employees&company_id=${this.companyId}`)
        ]);

        this.customers = customers;
        this.populateCustomDropdown('rrr_cust_type', custTypes, 'Select Customer Type...');
        this.populateCustomDropdown('rrr_main_region', regions, 'Select Main Region...');
        this.populateCustomDropdown('rrr_emp', employees, 'Select Employee...');
        this.populateCustomDropdown('rrr_sub_region', [], 'Select Sub Region...');
    },

    async loadSubRegions(regionId) {
        this.populateCustomDropdown('rrr_sub_region', [], 'Select Sub Region...');
        if (!regionId) return;

        try {
            const resp = await fetch(`api/maintain.php?action=get_sub_regions&region_id=${regionId}`);
            if (!resp.ok) return;
            const data = await resp.json();
            this.populateCustomDropdown('rrr_sub_region', Array.isArray(data) ? data : [], 'Select Sub Region...');
        } catch (err) {
            console.error('Failed to load sub regions:', err);
        }
    },

    setupCustomerSuggest() {
        const codeInput = document.getElementById('rrr_customer_code');
        const nameInput = document.getElementById('rrr_customer_name');
        const suggest = document.getElementById('rrr_customer_suggest');
        const hiddenInput = document.getElementById('rrr_customer_id');
        let suggestIndex = -1;

        const updateSuggestHighlight = (items) => {
            items.forEach((item, idx) => {
                if (idx === suggestIndex) {
                    item.classList.add('active');
                    item.scrollIntoView({ block: 'nearest' });
                } else {
                    item.classList.remove('active');
                }
            });
        };

        const handleKeydown = (e) => {
            if (suggest.style.display !== 'block') return;
            const items = suggest.querySelectorAll('div');
            if (!items.length) return;
            if (e.key === 'ArrowDown') {
                e.preventDefault();
                suggestIndex = (suggestIndex + 1) % items.length;
                updateSuggestHighlight(items);
            } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                suggestIndex = (suggestIndex - 1 + items.length) % items.length;
                updateSuggestHighlight(items);
            } else if (e.key === 'Enter') {
                e.preventDefault();
                if (suggestIndex >= 0 && suggestIndex < items.length) {
                    items[suggestIndex].click();
                } else {
                    items[0].click();
                }
            } else if (e.key === 'Escape') {
                suggest.style.display = 'none';
            }
        };

        const handleSearch = (val) => {
            if (!val || val.length < 1) { suggest.style.display = 'none'; return; }
            const q = val.toLowerCase();

            const filtered = this.customers.filter(item => {
                const code = String(item.code || '').toLowerCase();
                const name = String(item.name || '').toLowerCase();
                return code.includes(q) || name.includes(q);
            }).slice(0, 50);

            if (filtered.length > 0) {
                suggest.innerHTML = filtered.map((cust, idx) =>
                    `<div data-idx="${idx}">${this.escapeHtml(cust.code)} - ${this.escapeHtml(cust.name)}</div>`
                ).join('');
                suggest.querySelectorAll('div').forEach((div, idx) => {
                    div.addEventListener('click', () => {
                        const cust = filtered[idx];
                        codeInput.value = cust.code || '';
                        nameInput.value = cust.name || '';
                        hiddenInput.value = cust.id || '';
                        suggest.style.display = 'none';
                    });
                });
                suggest.style.display = 'block';
                suggestIndex = -1;
            } else {
                suggest.style.display = 'none';
            }
        };

        if (codeInput) {
            codeInput.addEventListener('input', (e) => handleSearch(e.target.value));
            codeInput.addEventListener('keydown', handleKeydown);
        }
        if (nameInput) {
            nameInput.addEventListener('input', (e) => handleSearch(e.target.value));
            nameInput.addEventListener('keydown', handleKeydown);
        }

        if (!window._rrrDocClickBound) {
            window._rrrDocClickBound = true;
            document.addEventListener('click', (e) => {
                const cInp = document.getElementById('rrr_customer_code');
                const nInp = document.getElementById('rrr_customer_name');
                const sug = document.getElementById('rrr_customer_suggest');
                if (sug && e.target !== cInp && e.target !== nInp && !sug.contains(e.target)) {
                    sug.style.display = 'none';
                }
            });
        }
    },

    async fetchReport() {
        let url = `api/recovery_receipts_report.php?action=get_data&company_id=${this.companyId}`;

        if (document.getElementById('rrr_use_cust_type').checked) {
            const val = document.getElementById('rrr_cust_type').value;
            if (val) url += `&customer_type_id=${encodeURIComponent(val)}`;
        }
        if (document.getElementById('rrr_use_customer').checked) {
            const custId = document.getElementById('rrr_customer_id').value;
            if (!custId) { alert('Please select a valid customer.'); return; }
            url += `&customer_id=${encodeURIComponent(custId)}`;
        }
        if (document.getElementById('rrr_use_main_region').checked) {
            const val = document.getElementById('rrr_main_region').value;
            if (val) url += `&region_id=${encodeURIComponent(val)}`;
        }
        if (document.getElementById('rrr_use_sub_region').checked) {
            const val = document.getElementById('rrr_sub_region').value;
            if (val) url += `&sub_region_id=${encodeURIComponent(val)}`;
        }
        if (document.getElementById('rrr_use_emp').checked) {
            const val = document.getElementById('rrr_emp').value;
            if (val) url += `&employee_id=${encodeURIComponent(val)}`;
        }
        if (document.getElementById('rrr_use_date').checked) {
            url += `&date_from=${encodeURIComponent(document.getElementById('rrr_date_from').value)}`;
            url += `&date_to=${encodeURIComponent(document.getElementById('rrr_date_to').value)}`;
        }

        try {
            const resp = await fetch(url);
            if (!resp.ok) throw new Error('API failed');
            const data = await resp.json();
            this.reportData = Array.isArray(data) ? data : [];
            this.renderTable();
        } catch (err) {
            console.error('Fetch report error:', err);
            alert('Error fetching report data');
        }
    },

    renderTable() {
        const tbody = document.getElementById('rrr_tbody');
        let t_received = 0, t_wht = 0, t_flood = 0, t_stax = 0, t_adv = 0, t_disc = 0;

        const rowsHtml = new Array(this.reportData.length);
        for (let idx = 0; idx < this.reportData.length; idx++) {
            const row = this.reportData[idx];
            t_received += parseFloat(row.received_amount) || 0;
            t_wht += parseFloat(row.wht_amount) || 0;
            t_flood += parseFloat(row.flood_tax) || 0;
            t_stax += parseFloat(row.gst_amount) || 0;
            t_adv += parseFloat(row.advance_adjusted) || 0;
            t_disc += parseFloat(row.discount_given) || 0;

            rowsHtml[idx] = `
                <tr data-idx="${idx}">
                    <td style="text-align:center;"><div class="rrr-row-pointer"></div></td>
                    <td style="text-align:center;">${this.escapeHtml(row.formatted_date || '')}</td>
                    <td style="text-align:center;">${this.escapeHtml(row.tran_no || '')}</td>
                    <td title="${this.escapeHtml(row.customer_name || '')}">${this.escapeHtml(row.customer_name || '')}</td>
                    <td title="${this.escapeHtml(row.cash_bank || '')}">${this.escapeHtml(row.cash_bank || '')}</td>
                    <td style="text-align:center;">${this.escapeHtml(row.cheque_no || '')}</td>
                    <td style="text-align:right;">${this.formatNumber(row.received_amount)}</td>
                    <td style="text-align:right;">${this.formatNumber(row.wht_amount)}</td>
                    <td style="text-align:right;">${this.formatNumber(row.flood_tax)}</td>
                    <td style="text-align:right;">${this.formatNumber(row.gst_amount)}</td>
                    <td style="text-align:right;">${this.formatNumber(row.advance_adjusted)}</td>
                    <td style="text-align:right;">${this.formatNumber(row.discount_given)}</td>
                </tr>
            `;
        }

        tbody.innerHTML = rowsHtml.join('');

        document.getElementById('rrr_tot_received').textContent = this.formatNumber(t_received);
        document.getElementById('rrr_tot_wht').textContent = this.formatNumber(t_wht);
        document.getElementById('rrr_tot_flood').textContent = this.formatNumber(t_flood);
        document.getElementById('rrr_tot_stax').textContent = this.formatNumber(t_stax);
        document.getElementById('rrr_tot_adv').textContent = this.formatNumber(t_adv);
        document.getElementById('rrr_tot_disc').textContent = this.formatNumber(t_disc);
    },

    formatNumber(num) {
        if (!num) return '0.00';
        return parseFloat(num).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    },

    async drillDown(row) {
        if (!row || !row.tran_no) return;
        const parts = row.tran_no.split(' ');
        if (parts.length < 2) return;

        const type = parts[0];
        const serialNo = parts[1];

        if (type === 'CRV') {
            window.openModularPopup('Navigation/Sales/cash_receipts.html', 'fa-file-invoice-dollar', 'Cash Receipt', async () => {
                try {
                    if (window.CRModule && window.CRModule.init) await window.CRModule.init();
                    fetch(`api/cash_receipts.php?action=get&serial_no=${serialNo}&company_id=${this.companyId}`)
                        .then(r => r.json())
                        .then(d => { if (d && d.id && window.CRModule) window.CRModule.loadData(d); });
                } catch (e) {
                    console.error('Drilldown error:', e);
                }
            }, 'Cash Receipts', true, true);
        } else if (type === 'BRV') {
            window.openModularPopup('Navigation/Sales/bank_receipts.html', 'fa-file-invoice-dollar', 'Bank Receipt', async () => {
                try {
                    if (window.BRModule && window.BRModule.init) await window.BRModule.init();
                    fetch(`api/bank_receipts.php?action=get&serial_no=${serialNo}&company_id=${this.companyId}`)
                        .then(r => r.json())
                        .then(d => { if (d && d.id && window.BRModule) window.BRModule.loadData(d); });
                } catch (e) {
                    console.error('Drilldown error:', e);
                }
            }, 'Bank Receipts', true, true);
        }
    },

    async printReport() {
        if (!this.reportData || this.reportData.length === 0) {
            alert('No data to print!');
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

        let t_received = 0, t_wht = 0, t_flood = 0, t_stax = 0, t_adv = 0, t_disc = 0;

        const rows = this.reportData.map(row => {
            t_received += parseFloat(row.received_amount) || 0;
            t_wht += parseFloat(row.wht_amount) || 0;
            t_flood += parseFloat(row.flood_tax) || 0;
            t_stax += parseFloat(row.gst_amount) || 0;
            t_adv += parseFloat(row.advance_adjusted) || 0;
            t_disc += parseFloat(row.discount_given) || 0;

            return `
                <tr>
                    <td style="text-align:center;">${this.escapeHtml(row.formatted_date || '')}</td>
                    <td style="text-align:center;">${this.escapeHtml(row.tran_no || '')}</td>
                    <td class="text-left">${this.escapeHtml(row.customer_name || '')}</td>
                    <td class="text-left">${this.escapeHtml(row.cash_bank || '')}</td>
                    <td style="text-align:center;">${this.escapeHtml(row.cheque_no || '')}</td>
                    <td style="text-align:right;">${this.formatNumber(row.received_amount)}</td>
                    <td style="text-align:right;">${this.formatNumber(row.wht_amount)}</td>
                    <td style="text-align:right;">${this.formatNumber(row.flood_tax)}</td>
                    <td style="text-align:right;">${this.formatNumber(row.gst_amount)}</td>
                    <td style="text-align:right;">${this.formatNumber(row.advance_adjusted)}</td>
                    <td style="text-align:right;">${this.formatNumber(row.discount_given)}</td>
                </tr>
            `;
        }).join('');

        let dateLine = '';
        if (document.getElementById('rrr_use_date').checked) {
            dateLine = `<h2 style="margin: 4px 0 0; font-size: 13px; color: #555;">Period: ${this.escapeHtml(document.getElementById('rrr_date_from').value)} To ${this.escapeHtml(document.getElementById('rrr_date_to').value)}</h2>`;
        }

        const printWin = window.open('', '_blank');
        printWin.document.write(`
            <html>
            <head>
                <title>Recovery / Receipt Report</title>
                <style>
                    body { font-family: Arial, sans-serif; font-size: 11px; margin: 16px; }
                    @page { size: landscape; margin: 10mm; }
                    .hdr { display: flex; align-items: center; justify-content: space-between; margin-bottom: 10px; padding-bottom: 6px; border-bottom: 2px solid ${themePrimary}; }
                    .hdr-left { width: 110px; text-align: left; }
                    .hdr-center { flex: 1; text-align: center; }
                    .hdr-right { width: 110px; text-align: right; }
                    .hdr h1 { margin: 0; font-size: 16px; color: ${themePrimary}; }
                    .hdr h2 { margin: 4px 0 0; font-size: 13px; color: #444; }
                    table { width: 100%; border-collapse: collapse; margin-top: 8px; }
                    th, td { border: 1px solid #cbd5e1; padding: 4px 5px; text-align: center; white-space: nowrap; }
                    th { background-color: ${themePrimary}; color: #ffffff; font-size: 10px; }
                    .text-left { text-align: left; }
                    .text-right { text-align: right; }
                    .tot-row { font-weight: bold; background-color: #f1f5f9; }
                </style>
            </head>
            <body>
                <div class="hdr">
                    <div class="hdr-left">${logoImg}</div>
                    <div class="hdr-center">
                        <h1>${this.escapeHtml(companyName)}</h1>
                        ${contactLine}
                        <h2>Recovery / Receipt Report</h2>
                        ${dateLine}
                    </div>
                    <div class="hdr-right"></div>
                </div>
                <table>
                    <thead>
                        <tr>
                            <th style="width:70px;">Date</th>
                            <th style="width:70px;">Tran No.</th>
                            <th class="text-left">Customer</th>
                            <th class="text-left" style="width:120px;">Cash / Bank</th>
                            <th style="width:80px;">Cheque No.</th>
                            <th class="text-right" style="width:90px;">Amount Received</th>
                            <th class="text-right" style="width:70px;">W.H. Tax</th>
                            <th class="text-right" style="width:70px;">Flood Tax</th>
                            <th class="text-right" style="width:70px;">Sales Tax</th>
                            <th class="text-right" style="width:70px;">Advance Adj.</th>
                            <th class="text-right" style="width:70px;">Discount</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${rows}
                    </tbody>
                    <tfoot>
                        <tr class="tot-row">
                            <td colspan="5" class="text-right">Totals</td>
                            <td class="text-right">${this.formatNumber(t_received)}</td>
                            <td class="text-right">${this.formatNumber(t_wht)}</td>
                            <td class="text-right">${this.formatNumber(t_flood)}</td>
                            <td class="text-right">${this.formatNumber(t_stax)}</td>
                            <td class="text-right">${this.formatNumber(t_adv)}</td>
                            <td class="text-right">${this.formatNumber(t_disc)}</td>
                        </tr>
                    </tfoot>
                </table>
                <div style="display:flex; justify-content:space-between; color:#777; font-size:9px; margin-top:15px; font-style:italic;">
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

    exportExcel() {
        if (!this.reportData || this.reportData.length === 0) {
            alert('No data to export!');
            return;
        }

        let csv = 'Date,Tran No.,Customer,Cash / Bank,Cheque No.,Amount Received,W.H. Tax,Flood Tax,Sales Tax,Advance Adj.,Discount\n';
        let t_received = 0, t_wht = 0, t_flood = 0, t_stax = 0, t_adv = 0, t_disc = 0;

        this.reportData.forEach(row => {
            t_received += parseFloat(row.received_amount) || 0;
            t_wht += parseFloat(row.wht_amount) || 0;
            t_flood += parseFloat(row.flood_tax) || 0;
            t_stax += parseFloat(row.gst_amount) || 0;
            t_adv += parseFloat(row.advance_adjusted) || 0;
            t_disc += parseFloat(row.discount_given) || 0;

            const safeCustomer = (row.customer_name || '').replace(/"/g, '""');
            const safeCashBank = (row.cash_bank || '').replace(/"/g, '""');
            const safeDate = row.formatted_date || '';
            const safeTranNo = row.tran_no || '';
            const safeChequeNo = (row.cheque_no || '').replace(/"/g, '""');

            csv += `"${safeDate}","${safeTranNo}","${safeCustomer}","${safeCashBank}","${safeChequeNo}",${row.received_amount},${row.wht_amount},${row.flood_tax},${row.gst_amount},${row.advance_adjusted},${row.discount_given}\n`;
        });

        csv += `,,,,"Totals:",${t_received},${t_wht},${t_flood},${t_stax},${t_adv},${t_disc}\n`;

        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
        const link = document.createElement('a');
        const url = URL.createObjectURL(blob);
        link.setAttribute('href', url);
        link.setAttribute('download', `Recovery_Receipt_Report_${this.getLocalDateStr()}.csv`);
        link.style.visibility = 'hidden';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    }
};

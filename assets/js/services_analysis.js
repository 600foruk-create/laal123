window.ServicesAnalysisModule = {
    isInitialized: false,
    reportData: [],
    customers: [],
    items: [],
    selectedIndex: -1,
    ddState: {},

    getLocalDateStr: function (d = new Date()) {
        const y = d.getFullYear();
        const m = String(d.getMonth() + 1).padStart(2, '0');
        const day = String(d.getDate()).padStart(2, '0');
        return `${y}-${m}-${day}`;
    },

    escapeHtml: function (str) {
        return String(str ?? '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    },

    init: async function () {
        const marker = document.getElementById('sva_date_from');
        if (marker && marker.dataset.svaBound === '1') return;
        if (marker) marker.dataset.svaBound = '1';

        this.initCustomDropdowns();
        this.bindEvents();
        this.setupItemSearch();
        this.setupCustomerSearch();
        this.setupCheckboxToggles();

        const today = this.getLocalDateStr();
        const df = document.getElementById('sva_date_from');
        const dt = document.getElementById('sva_date_to');
        if (df) df.value = today;
        if (dt) dt.value = today;

        await this.loadLookups();
        this.isInitialized = true;
    },

    initCustomDropdowns: function () {
        const configs = [
            { ddId: 'sva_region_dd', hiddenId: 'sva_region', placeholder: 'Select Main Region...', onChange: (val) => this.loadSubRegions(val) },
            { ddId: 'sva_sub_region_dd', hiddenId: 'sva_sub_region', placeholder: 'Select Sub Region...' },
            { ddId: 'sva_business_dd', hiddenId: 'sva_business', placeholder: 'Select Business Sector...' },
            { ddId: 'sva_dept_dd', hiddenId: 'sva_dept', placeholder: 'Select Department...' },
            { ddId: 'sva_emp_dd', hiddenId: 'sva_emp', placeholder: 'Select Employee...' }
        ];

        configs.forEach(cfg => {
            const root = document.getElementById(cfg.ddId);
            if (!root) return;
            const trigger = root.querySelector('.sva-dd-trigger');
            const search = root.querySelector('.sva-dd-search');
            const list = root.querySelector('.sva-dd-list');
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
                const visibleItems = Array.from(list.querySelectorAll('.sva-dd-item'));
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
                const itemEl = e.target.closest('.sva-dd-item');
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

        if (!window._svaDdGlobalClick) {
            window._svaDdGlobalClick = true;
            document.addEventListener('click', (e) => {
                if (!e.target.closest('.sva-dd')) {
                    document.querySelectorAll('.sva-dd.open').forEach(dd => dd.classList.remove('open'));
                }
            });
        }
    },

    closeAllDropdowns: function () {
        document.querySelectorAll('#sva_root .sva-dd.open').forEach(dd => dd.classList.remove('open'));
    },

    setDropdownDisabled: function (hiddenId, disabled) {
        const st = this.ddState[hiddenId];
        if (!st) return;
        st.root.classList.toggle('disabled', !!disabled);
        if (disabled) st.root.classList.remove('open');
    },

    populateCustomDropdown: function (hiddenId, items, defaultText) {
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

    renderDropdownList: function (hiddenId, query) {
        const st = this.ddState[hiddenId];
        if (!st) return;
        const q = (query || '').trim().toLowerCase();
        const curVal = st.hidden.value;
        const filtered = q
            ? st.items.filter(it => it.label.toLowerCase().includes(q))
            : st.items;

        let html = `<div class="sva-dd-item${curVal === '' ? ' selected' : ''}" data-value="" data-label="${this.escapeHtml(st.placeholder)}">${this.escapeHtml(st.placeholder)}</div>`;
        for (let i = 0; i < filtered.length; i++) {
            const it = filtered[i];
            const sel = it.value === curVal ? ' selected' : '';
            html += `<div class="sva-dd-item${sel}" data-value="${this.escapeHtml(it.value)}" data-label="${this.escapeHtml(it.label)}">${this.escapeHtml(it.label)}</div>`;
        }
        st.list.innerHTML = html;
    },

    bindEvents: function () {
        if (window.ServicesAnalysisModule && window.ServicesAnalysisModule.handleKeydown) {
            document.removeEventListener('keydown', window.ServicesAnalysisModule.handleKeydown);
        }

        if (!window._svaDocClickBound) {
            window._svaDocClickBound = true;
            document.addEventListener('click', (e) => {
                if (e.target.id !== 'sva_item_code' && e.target.id !== 'sva_item_name' && !e.target.closest('#sva_item_suggest')) {
                    const itemSugg = document.getElementById('sva_item_suggest');
                    if (itemSugg) itemSugg.style.display = 'none';
                }
                if (!e.target.closest('#sva_use_customer') && e.target.id !== 'sva_customer_code' && e.target.id !== 'sva_customer_name' && !e.target.closest('#sva_customer_suggest')) {
                    const custSugg = document.getElementById('sva_customer_suggest');
                    if (custSugg) custSugg.style.display = 'none';
                }
            });
        }

        const tbody = document.getElementById('sva_tbody');
        if (tbody) {
            tbody.addEventListener('click', (e) => {
                const tr = e.target.closest('tr[data-idx]');
                if (!tr) return;
                const idx = parseInt(tr.dataset.idx, 10);
                if (!isNaN(idx)) this.selectRow(idx);
            });
            tbody.addEventListener('dblclick', (e) => {
                const tr = e.target.closest('tr[data-idx]');
                if (!tr) return;
                const idx = parseInt(tr.dataset.idx, 10);
                const row = this.reportData[idx];
                if (row) this.openInvoice(row.invoice_id);
            });
        }

        const rootEl = document.getElementById('sva_root');
        if (rootEl) {
            rootEl.addEventListener('keydown', (e) => {
                if (e.target.closest('input, select, textarea, .sva-dd-trigger')) return;
                const navKeys = ['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', 'Home', 'End', 'Enter'];
                if (!navKeys.includes(e.key)) return;
                if (!this.reportData || this.reportData.length === 0) return;

                e.preventDefault();
                e.stopPropagation();

                if (e.key === 'Enter') {
                    if (this.selectedIndex >= 0 && this.reportData[this.selectedIndex]) {
                        this.openInvoice(this.reportData[this.selectedIndex].invoice_id);
                    }
                    return;
                }

                const container = document.getElementById('sva_table_container');
                const firstRow = tbody ? tbody.querySelector('tr[data-idx]') : null;
                const rowH = firstRow ? (firstRow.offsetHeight || 22) : 22;
                const pageStep = container ? Math.max(10, Math.floor(container.clientHeight / rowH) - 1) : 12;

                let targetIdx = this.selectedIndex;
                if (e.key === 'ArrowDown') {
                    targetIdx = this.selectedIndex < 0 ? 0 : Math.min(this.reportData.length - 1, this.selectedIndex + 1);
                } else if (e.key === 'ArrowUp') {
                    targetIdx = this.selectedIndex < 0 ? 0 : Math.max(0, this.selectedIndex - 1);
                } else if (e.key === 'PageDown') {
                    targetIdx = this.selectedIndex < 0 ? Math.min(this.reportData.length - 1, pageStep) : Math.min(this.reportData.length - 1, this.selectedIndex + pageStep);
                } else if (e.key === 'PageUp') {
                    targetIdx = this.selectedIndex < 0 ? 0 : Math.max(0, this.selectedIndex - pageStep);
                } else if (e.key === 'Home') {
                    targetIdx = 0;
                } else if (e.key === 'End') {
                    targetIdx = this.reportData.length - 1;
                }

                this.selectRow(targetIdx);
            });
        }
    },

    setupCheckboxToggles: function () {
        const ddToggles = [
            { chk: 'sva_use_region', hidden: 'sva_region' },
            { chk: 'sva_use_sub_region', hidden: 'sva_sub_region' },
            { chk: 'sva_use_business', hidden: 'sva_business' },
            { chk: 'sva_use_dept', hidden: 'sva_dept' },
            { chk: 'sva_use_emp', hidden: 'sva_emp' }
        ];

        ddToggles.forEach(t => {
            const chk = document.getElementById(t.chk);
            if (!chk) return;
            chk.addEventListener('change', (e) => {
                this.setDropdownDisabled(t.hidden, !e.target.checked);
            });
        });

        const custChk = document.getElementById('sva_use_customer');
        if (custChk) {
            custChk.addEventListener('change', (e) => {
                const c = document.getElementById('sva_customer_code');
                const n = document.getElementById('sva_customer_name');
                if (c) c.disabled = !e.target.checked;
                if (n) n.disabled = !e.target.checked;
                if (!e.target.checked) {
                    if (c) c.value = '';
                    if (n) n.value = '';
                    const h = document.getElementById('sva_customer_id');
                    if (h) h.value = '';
                } else if (c) {
                    c.focus();
                }
            });
        }

        const dateChk = document.getElementById('sva_use_date');
        if (dateChk) {
            dateChk.addEventListener('change', (e) => {
                const df = document.getElementById('sva_date_from');
                const dt = document.getElementById('sva_date_to');
                if (df) df.disabled = !e.target.checked;
                if (dt) dt.disabled = !e.target.checked;
            });
        }
    },

    loadLookups: async function () {
        const session = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
        const companyId = window.selectedCompanyId || session.company_id || 1;

        const safeJson = async (url) => {
            try {
                const r = await fetch(url);
                if (!r.ok) return [];
                const d = await r.json();
                return Array.isArray(d) ? d : [];
            } catch (e) {
                console.error('Lookup error:', url, e);
                return [];
            }
        };

        const [items, customers, regions, sectors, depts, emps] = await Promise.all([
            safeJson(`api/services_analysis.php?action=get_items&company_id=${companyId}`),
            safeJson(`api/maintain.php?action=get_all_customers&company_id=${companyId}`),
            safeJson(`api/maintain.php?action=get_regions&company_id=${companyId}`),
            safeJson(`api/maintain.php?action=get_sectors&company_id=${companyId}`),
            safeJson(`api/maintain.php?action=get_departments&company_id=${companyId}`),
            safeJson(`api/maintain.php?action=get_employees&company_id=${companyId}`)
        ]);

        this.items = items;
        this.customers = customers;
        this.populateCustomDropdown('sva_region', regions, 'Select Main Region...');
        this.populateCustomDropdown('sva_sub_region', [], 'Select Sub Region...');
        this.populateCustomDropdown('sva_business', sectors, 'Select Business Sector...');
        this.populateCustomDropdown('sva_dept', depts, 'Select Department...');
        this.populateCustomDropdown('sva_emp', emps, 'Select Employee...');
    },

    loadSubRegions: async function (regionId) {
        this.populateCustomDropdown('sva_sub_region', [], 'Select Sub Region...');
        if (!regionId) return;
        try {
            const r = await fetch(`api/maintain.php?action=get_sub_regions&region_id=${regionId}`);
            if (!r.ok) return;
            const d = await r.json();
            this.populateCustomDropdown('sva_sub_region', Array.isArray(d) ? d : [], 'Select Sub Region...');
        } catch (e) {
            console.error('Failed to load sub regions:', e);
        }
    },

    selectItem: function (id, code, name) {
        document.getElementById('sva_item_id').value = id;
        document.getElementById('sva_item_code').value = code;
        document.getElementById('sva_item_name').value = name;
        document.getElementById('sva_item_suggest').style.display = 'none';
    },

    setupItemSearch: function () {
        const self = this;
        const codeInput = document.getElementById('sva_item_code');
        const nameInput = document.getElementById('sva_item_name');
        const suggest = document.getElementById('sva_item_suggest');
        const hiddenInput = document.getElementById('sva_item_id');
        if (!codeInput || !nameInput || !suggest || !hiddenInput) return;

        let suggestIndex = -1;

        const handleSearch = (val) => {
            if (!val) { suggest.style.display = 'none'; return; }
            const q = val.toLowerCase();
            const filtered = self.items.filter(item => {
                const code = String(item.code || '').toLowerCase();
                const name = String(item.name || '').toLowerCase();
                return code.includes(q) || name.includes(q);
            }).slice(0, 30);

            if (filtered.length > 0) {
                suggestIndex = -1;
                suggest.innerHTML = filtered.map((item, idx) =>
                    `<div data-idx="${idx}">${self.escapeHtml(item.code || '')} &nbsp; ${self.escapeHtml(item.name || '')}</div>`
                ).join('');
                suggest.querySelectorAll('div').forEach((div, idx) => {
                    div.addEventListener('click', () => {
                        const it = filtered[idx];
                        self.selectItem(it.id, it.code || '', it.name || '');
                    });
                });
                suggest.style.display = 'block';
            } else {
                suggest.style.display = 'none';
            }
        };

        const onInput = (e) => {
            hiddenInput.value = '';
            handleSearch(e.target.value.trim());
        };
        codeInput.addEventListener('input', onInput);
        nameInput.addEventListener('input', onInput);
        codeInput.addEventListener('focus', function () { this.select(); handleSearch(this.value.trim()); });
        nameInput.addEventListener('focus', function () { this.select(); handleSearch(this.value.trim()); });

        const updateHighlight = (items) => {
            items.forEach((item, idx) => {
                item.classList.toggle('active', idx === suggestIndex);
                if (idx === suggestIndex) item.scrollIntoView({ block: 'nearest' });
            });
        };

        const onKeydown = (e) => {
            if (suggest.style.display !== 'block') return;
            const items = suggest.querySelectorAll('div');
            if (!items.length) return;
            if (e.key === 'ArrowDown') {
                e.preventDefault();
                suggestIndex = (suggestIndex + 1) % items.length;
                updateHighlight(items);
            } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                suggestIndex = (suggestIndex - 1 + items.length) % items.length;
                updateHighlight(items);
            } else if (e.key === 'Enter') {
                e.preventDefault();
                const target = items[suggestIndex >= 0 ? suggestIndex : 0];
                if (target) target.click();
            } else if (e.key === 'Escape') {
                suggest.style.display = 'none';
            }
        };
        codeInput.addEventListener('keydown', onKeydown);
        nameInput.addEventListener('keydown', onKeydown);
    },

    selectCustomer: function (id, code, name) {
        document.getElementById('sva_customer_id').value = id;
        document.getElementById('sva_customer_code').value = code;
        document.getElementById('sva_customer_name').value = name;
        document.getElementById('sva_customer_suggest').style.display = 'none';
    },

    setupCustomerSearch: function () {
        const self = this;
        const codeInput = document.getElementById('sva_customer_code');
        const nameInput = document.getElementById('sva_customer_name');
        const suggest = document.getElementById('sva_customer_suggest');
        const hiddenInput = document.getElementById('sva_customer_id');
        if (!codeInput || !nameInput || !suggest || !hiddenInput) return;

        let suggestIndex = -1;

        const handleSearch = (val) => {
            if (!val) { suggest.style.display = 'none'; return; }
            const q = val.toLowerCase();
            const filtered = self.customers.filter(item => {
                const code = String(item.code || '').toLowerCase();
                const name = String(item.name || '').toLowerCase();
                return code.includes(q) || name.includes(q);
            }).slice(0, 30);

            if (filtered.length > 0) {
                suggestIndex = -1;
                suggest.innerHTML = filtered.map((item, idx) =>
                    `<div data-idx="${idx}">${self.escapeHtml(item.code || '')} &nbsp; ${self.escapeHtml(item.name || '')}</div>`
                ).join('');
                suggest.querySelectorAll('div').forEach((div, idx) => {
                    div.addEventListener('click', () => {
                        const it = filtered[idx];
                        self.selectCustomer(it.id, it.code || '', it.name || '');
                    });
                });
                suggest.style.display = 'block';
            } else {
                suggest.style.display = 'none';
            }
        };

        const onInput = (e) => {
            hiddenInput.value = '';
            handleSearch(e.target.value.trim());
        };
        codeInput.addEventListener('input', onInput);
        nameInput.addEventListener('input', onInput);
        codeInput.addEventListener('focus', function () { this.select(); handleSearch(this.value.trim()); });
        nameInput.addEventListener('focus', function () { this.select(); handleSearch(this.value.trim()); });

        const updateHighlight = (items) => {
            items.forEach((item, idx) => {
                item.classList.toggle('active', idx === suggestIndex);
                if (idx === suggestIndex) item.scrollIntoView({ block: 'nearest' });
            });
        };

        const onKeydown = (e) => {
            if (suggest.style.display !== 'block') return;
            const items = suggest.querySelectorAll('div');
            if (!items.length) return;
            if (e.key === 'ArrowDown') {
                e.preventDefault();
                suggestIndex = (suggestIndex + 1) % items.length;
                updateHighlight(items);
            } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                suggestIndex = (suggestIndex - 1 + items.length) % items.length;
                updateHighlight(items);
            } else if (e.key === 'Enter') {
                e.preventDefault();
                const target = items[suggestIndex >= 0 ? suggestIndex : 0];
                if (target) target.click();
            } else if (e.key === 'Escape') {
                suggest.style.display = 'none';
            }
        };
        codeInput.addEventListener('keydown', onKeydown);
        nameInput.addEventListener('keydown', onKeydown);
    },

    formatNumber: function (num) {
        return parseFloat(num || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    },

    display: async function () {
        const session = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
        const companyId = window.selectedCompanyId || session.company_id || 1;

        let qs = `?action=get_data&company_id=${companyId}`;
        const itemId = document.getElementById('sva_item_id').value;
        if (itemId) qs += `&item_coa_id=${encodeURIComponent(itemId)}`;

        if (document.getElementById('sva_use_customer').checked) {
            const v = document.getElementById('sva_customer_id').value;
            if (v) qs += `&customer_coa_id=${encodeURIComponent(v)}`;
        }
        if (document.getElementById('sva_use_region').checked) {
            const v = document.getElementById('sva_region').value;
            if (v) qs += `&region_id=${encodeURIComponent(v)}`;
        }
        if (document.getElementById('sva_use_sub_region').checked) {
            const v = document.getElementById('sva_sub_region').value;
            if (v) qs += `&sub_region_id=${encodeURIComponent(v)}`;
        }
        if (document.getElementById('sva_use_business').checked) {
            const v = document.getElementById('sva_business').value;
            if (v) qs += `&business_sector_id=${encodeURIComponent(v)}`;
        }
        if (document.getElementById('sva_use_dept').checked) {
            const v = document.getElementById('sva_dept').value;
            if (v) qs += `&department_id=${encodeURIComponent(v)}`;
        }
        if (document.getElementById('sva_use_emp').checked) {
            const v = document.getElementById('sva_emp').value;
            if (v) qs += `&employee_id=${encodeURIComponent(v)}`;
        }
        if (document.getElementById('sva_use_date').checked) {
            qs += `&from_date=${encodeURIComponent(document.getElementById('sva_date_from').value)}`;
            qs += `&to_date=${encodeURIComponent(document.getElementById('sva_date_to').value)}`;
        }

        try {
            const res = await fetch(`api/services_analysis.php${qs}`);
            if (res.ok) {
                const json = await res.json();
                if (json.error) {
                    alert(json.message);
                } else {
                    this.reportData = json.data || [];
                    this.renderTable();
                }
            }
        } catch (e) {
            console.error(e);
            alert('Failed to fetch data.');
        }
    },

    renderTable: function () {
        const tbody = document.getElementById('sva_tbody');
        if (!tbody) return;
        this.selectedIndex = -1;

        let t_qty = 0, t_gross = 0, t_disc = 0, t_excl = 0, t_stax = 0, t_ftax = 0, t_incl = 0;

        if (!this.reportData || this.reportData.length === 0) {
            tbody.innerHTML = '<tr><td colspan="13" style="text-align: center; padding: 12px; color: #64748b;">No records found</td></tr>';
            document.getElementById('sva_tot_qty').textContent = '0.00';
            document.getElementById('sva_tot_gross').textContent = '0.00';
            document.getElementById('sva_tot_disc').textContent = '0.00';
            document.getElementById('sva_tot_excl').textContent = '0.00';
            document.getElementById('sva_tot_stax').textContent = '0.00';
            document.getElementById('sva_tot_ftax').textContent = '0.00';
            document.getElementById('sva_tot_incl').textContent = '0.00';
            return;
        }

        const rowsHtml = new Array(this.reportData.length);
        for (let idx = 0; idx < this.reportData.length; idx++) {
            const row = this.reportData[idx];
            const qty = parseFloat(row.quantity) || 0;
            const rate = parseFloat(row.rate) || 0;
            const gross = parseFloat(row.gross_amount) || 0;
            const disc = parseFloat(row.discount_amount) || 0;
            const excl = parseFloat(row.amount_excl_tax) || 0;
            const stax = parseFloat(row.sales_tax) || 0;
            const ftax = parseFloat(row.fur_tax) || 0;
            const incl = parseFloat(row.amount_incl_tax) || 0;

            t_qty += qty;
            t_gross += gross;
            t_disc += disc;
            t_excl += excl;
            t_stax += stax;
            t_ftax += ftax;
            t_incl += incl;

            rowsHtml[idx] = `
                <tr data-idx="${idx}">
                    <td style="text-align: center;"><span class="sva-row-pointer"></span></td>
                    <td style="text-align: center;">${this.escapeHtml(row.invoice_no || '')}</td>
                    <td style="text-align: center;">${this.escapeHtml(row.formatted_date || row.invoice_date || '')}</td>
                    <td style="text-align: left;" title="${this.escapeHtml(row.customer_name || '')}">${this.escapeHtml(row.customer_name || '')}</td>
                    <td style="text-align: right;">${this.formatNumber(qty)}</td>
                    <td style="text-align: center;">${this.escapeHtml(row.unit || '')}</td>
                    <td style="text-align: right;">${this.formatNumber(rate)}</td>
                    <td style="text-align: right;">${this.formatNumber(gross)}</td>
                    <td style="text-align: right;">${this.formatNumber(disc)}</td>
                    <td style="text-align: right;">${this.formatNumber(excl)}</td>
                    <td style="text-align: right;">${this.formatNumber(stax)}</td>
                    <td style="text-align: right;">${this.formatNumber(ftax)}</td>
                    <td style="text-align: right;">${this.formatNumber(incl)}</td>
                </tr>
            `;
        }

        tbody.innerHTML = rowsHtml.join('');
        document.getElementById('sva_tot_qty').textContent = this.formatNumber(t_qty);
        document.getElementById('sva_tot_gross').textContent = this.formatNumber(t_gross);
        document.getElementById('sva_tot_disc').textContent = this.formatNumber(t_disc);
        document.getElementById('sva_tot_excl').textContent = this.formatNumber(t_excl);
        document.getElementById('sva_tot_stax').textContent = this.formatNumber(t_stax);
        document.getElementById('sva_tot_ftax').textContent = this.formatNumber(t_ftax);
        document.getElementById('sva_tot_incl').textContent = this.formatNumber(t_incl);
    },

    selectRow: function (index) {
        const tbody = document.getElementById('sva_tbody');
        if (!tbody) return;
        const prev = tbody.querySelector('tr.selected');
        if (prev) prev.classList.remove('selected');
        const target = tbody.querySelector(`tr[data-idx="${index}"]`);
        if (target) {
            target.classList.add('selected');
            this.selectedIndex = index;
            target.scrollIntoView({ block: 'nearest' });
            const rootEl = document.getElementById('sva_root');
            if (rootEl && document.activeElement !== rootEl) {
                rootEl.focus({ preventScroll: true });
            }
        }
    },

    openInvoice: function (invoiceId) {
        if (!invoiceId) return;
        if (window.hideAllDropdowns) window.hideAllDropdowns();
        if (typeof openModularPopup === 'function') {
            openModularPopup('Navigation/Sales/sale_invoice.html', 'fa-file-invoice-dollar', 'Sale Invoice', async () => {
                const session = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
                const companyId = window.selectedCompanyId || session.company_id || 1;
                if (window.SIModule) {
                    if (window.SIModule.init) await window.SIModule.init();
                    window.SIModule.currentId = invoiceId;
                }
                try {
                    const r = await fetch(`api/sale_invoice.php?action=get_invoice&id=${invoiceId}&company_id=${companyId}`);
                    if (!r.ok) throw new Error(`HTTP Error: ${r.status}`);
                    const d = await r.json();
                    if (d && d.id && window.SIModule) {
                        window.SIModule.loadInvoiceData(d);
                    }
                } catch (e) {
                    console.error('Error loading invoice:', e);
                }
            }, 'Sale Invoice', true, true);
        }
    },

    printReport: async function () {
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

        const itemCode = document.getElementById('sva_item_code').value;
        const itemName = document.getElementById('sva_item_name').value;
        const itemTitle = itemName ? `${itemCode} - ${itemName}` : 'All Services';

        let periodStr = 'All Dates';
        if (document.getElementById('sva_use_date').checked) {
            const f = document.getElementById('sva_date_from').value;
            const t = document.getElementById('sva_date_to').value;
            if (f || t) periodStr = `${f || 'Start'} to ${t || 'End'}`;
        }

        let t_qty = 0, t_gross = 0, t_disc = 0, t_excl = 0, t_stax = 0, t_ftax = 0, t_incl = 0;
        const rowsHtml = this.reportData.map(row => {
            const qty = parseFloat(row.quantity) || 0;
            const gross = parseFloat(row.gross_amount) || 0;
            const disc = parseFloat(row.discount_amount) || 0;
            const excl = parseFloat(row.amount_excl_tax) || 0;
            const stax = parseFloat(row.sales_tax) || 0;
            const ftax = parseFloat(row.fur_tax) || 0;
            const incl = parseFloat(row.amount_incl_tax) || 0;

            t_qty += qty; t_gross += gross; t_disc += disc; t_excl += excl;
            t_stax += stax; t_ftax += ftax; t_incl += incl;

            return `
                <tr>
                    <td style="text-align: center;">${this.escapeHtml(row.invoice_no || '')}</td>
                    <td style="text-align: center;">${this.escapeHtml(row.formatted_date || row.invoice_date || '')}</td>
                    <td style="text-align: left;">${this.escapeHtml(row.customer_name || '')}</td>
                    <td style="text-align: right;">${this.formatNumber(qty)}</td>
                    <td style="text-align: center;">${this.escapeHtml(row.unit || '')}</td>
                    <td style="text-align: right;">${this.formatNumber(row.rate)}</td>
                    <td style="text-align: right;">${this.formatNumber(gross)}</td>
                    <td style="text-align: right;">${this.formatNumber(disc)}</td>
                    <td style="text-align: right;">${this.formatNumber(excl)}</td>
                    <td style="text-align: right;">${this.formatNumber(stax)}</td>
                    <td style="text-align: right;">${this.formatNumber(ftax)}</td>
                    <td style="text-align: right;">${this.formatNumber(incl)}</td>
                </tr>
            `;
        }).join('');

        const printWin = window.open('', '_blank');
        printWin.document.write(`
            <!DOCTYPE html>
            <html>
            <head>
                <title>Services Analysis</title>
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
                        <h2>Services Analysis: ${this.escapeHtml(itemTitle)}</h2>
                        <div style="font-size:11px; color:#555; margin-top:2px;">Period: ${this.escapeHtml(periodStr)}</div>
                    </div>
                    <div class="hdr-right"></div>
                </div>
                <table>
                    <thead>
                        <tr>
                            <th>Tran. No.</th>
                            <th>Date</th>
                            <th style="text-align: left;">Customer</th>
                            <th style="text-align: right;">Quantity</th>
                            <th>Unit</th>
                            <th style="text-align: right;">Rate</th>
                            <th style="text-align: right;">Gross Amt.</th>
                            <th style="text-align: right;">Discount</th>
                            <th style="text-align: right;">Amt. Excl. Tax</th>
                            <th style="text-align: right;">G.S.T.</th>
                            <th style="text-align: right;">S.E.D.</th>
                            <th style="text-align: right;">Amt. Incl. Tax</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${rowsHtml}
                    </tbody>
                    <tfoot>
                        <tr class="tot-row">
                            <td colspan="3" style="text-align: right;">Totals Rs.</td>
                            <td style="text-align: right;">${this.formatNumber(t_qty)}</td>
                            <td></td>
                            <td></td>
                            <td style="text-align: right;">${this.formatNumber(t_gross)}</td>
                            <td style="text-align: right;">${this.formatNumber(t_disc)}</td>
                            <td style="text-align: right;">${this.formatNumber(t_excl)}</td>
                            <td style="text-align: right;">${this.formatNumber(t_stax)}</td>
                            <td style="text-align: right;">${this.formatNumber(t_ftax)}</td>
                            <td style="text-align: right;">${this.formatNumber(t_incl)}</td>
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

    exportExcel: function () {
        if (!this.reportData || this.reportData.length === 0) {
            alert('No data to export.');
            return;
        }

        let csv = 'Tran. No.,Date,Customer,Quantity,Unit,Rate,Gross Amount,Discount,Amt. Excl. Tax,G.S.T.,S.E.D.,Amt. Incl. Tax\n';
        let t_qty = 0, t_gross = 0, t_disc = 0, t_excl = 0, t_stax = 0, t_ftax = 0, t_incl = 0;

        this.reportData.forEach(row => {
            const qty = parseFloat(row.quantity) || 0;
            const gross = parseFloat(row.gross_amount) || 0;
            const disc = parseFloat(row.discount_amount) || 0;
            const excl = parseFloat(row.amount_excl_tax) || 0;
            const stax = parseFloat(row.sales_tax) || 0;
            const ftax = parseFloat(row.fur_tax) || 0;
            const incl = parseFloat(row.amount_incl_tax) || 0;

            t_qty += qty; t_gross += gross; t_disc += disc; t_excl += excl;
            t_stax += stax; t_ftax += ftax; t_incl += incl;

            const safeCust = String(row.customer_name || '').replace(/"/g, '""');
            csv += `"${row.invoice_no || ''}","${row.formatted_date || row.invoice_date || ''}","${safeCust}",${qty.toFixed(2)},"${row.unit || ''}",${parseFloat(row.rate || 0).toFixed(2)},${gross.toFixed(2)},${disc.toFixed(2)},${excl.toFixed(2)},${stax.toFixed(2)},${ftax.toFixed(2)},${incl.toFixed(2)}\n`;
        });

        csv += `,,"Totals Rs.",${t_qty.toFixed(2)},,,${t_gross.toFixed(2)},${t_disc.toFixed(2)},${t_excl.toFixed(2)},${t_stax.toFixed(2)},${t_ftax.toFixed(2)},${t_incl.toFixed(2)}\n`;

        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `Services_Analysis_${this.getLocalDateStr()}.csv`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
    }
};

window.ItemSaleSummaryModule = {
    isInitialized: false,
    reportData: [],
    customers: [],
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

    init: async function() {
        const marker = document.getElementById('iss_use_date');
        if (marker && marker.dataset.issBound === '1') return;
        if (marker) marker.dataset.issBound = '1';

        this.initCustomDropdowns();
        this.bindEvents();
        this.setupCustomerSearch();
        this.setupCheckboxToggles();

        const today = this.getLocalDateStr();
        const df = document.getElementById('iss_date_from');
        const dt = document.getElementById('iss_date_to');
        if (df) df.value = today;
        if (dt) dt.value = today;

        await this.loadLookups();
        this.isInitialized = true;
    },

    initCustomDropdowns: function() {
        const configs = [
            { ddId: 'iss_item_cat_dd', hiddenId: 'iss_item_cat', placeholder: 'Select Item Category...' },
            { ddId: 'iss_item_sub_cat_dd', hiddenId: 'iss_item_sub_cat', placeholder: 'Select Sub Category...' },
            { ddId: 'iss_cust_type_dd', hiddenId: 'iss_cust_type', placeholder: 'Select Customer Type...' },
            { ddId: 'iss_region_dd', hiddenId: 'iss_region', placeholder: 'Select Main Region...', onChange: (val) => this.loadSubRegions(val) },
            { ddId: 'iss_sub_region_dd', hiddenId: 'iss_sub_region', placeholder: 'Select Sub Region...' },
            { ddId: 'iss_business_dd', hiddenId: 'iss_business', placeholder: 'Select Business Sector...' },
            { ddId: 'iss_dept_dd', hiddenId: 'iss_dept', placeholder: 'Select Department...' },
            { ddId: 'iss_emp_dd', hiddenId: 'iss_emp', placeholder: 'Select Employee...' }
        ];

        configs.forEach(cfg => {
            const root = document.getElementById(cfg.ddId);
            if (!root) return;
            const trigger = root.querySelector('.iss-dd-trigger');
            const search = root.querySelector('.iss-dd-search');
            const list = root.querySelector('.iss-dd-list');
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
                const visibleItems = Array.from(list.querySelectorAll('.iss-dd-item'));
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
                const itemEl = e.target.closest('.iss-dd-item');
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

        if (!window._issDdGlobalClick) {
            window._issDdGlobalClick = true;
            document.addEventListener('click', (e) => {
                if (!e.target.closest('.iss-dd')) {
                    document.querySelectorAll('.iss-dd.open').forEach(dd => dd.classList.remove('open'));
                }
            });
        }
    },

    closeAllDropdowns: function() {
        document.querySelectorAll('#iss_root .iss-dd.open').forEach(dd => dd.classList.remove('open'));
    },

    setDropdownDisabled: function(hiddenId, disabled) {
        const st = this.ddState[hiddenId];
        if (!st) return;
        st.root.classList.toggle('disabled', !!disabled);
        if (disabled) st.root.classList.remove('open');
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

        let html = `<div class="iss-dd-item${curVal === '' ? ' selected' : ''}" data-value="" data-label="${this.escapeHtml(st.placeholder)}">${this.escapeHtml(st.placeholder)}</div>`;
        for (let i = 0; i < filtered.length; i++) {
            const it = filtered[i];
            const sel = it.value === curVal ? ' selected' : '';
            html += `<div class="iss-dd-item${sel}" data-value="${this.escapeHtml(it.value)}" data-label="${this.escapeHtml(it.label)}">${this.escapeHtml(it.label)}</div>`;
        }
        st.list.innerHTML = html;
    },

    bindEvents: function() {
        if (!window._issDocClickBound) {
            window._issDocClickBound = true;
            document.addEventListener('click', (e) => {
                if (!e.target.closest('#iss_use_customer') && e.target.id !== 'iss_customer_code' && e.target.id !== 'iss_customer_name' && !e.target.closest('#iss_customer_suggest')) {
                    const sugg = document.getElementById('iss_customer_suggest');
                    if (sugg) sugg.style.display = 'none';
                }
            });
        }

        document.querySelectorAll('#iss_root input[name="iss_inv_type"]').forEach(r => {
            r.addEventListener('change', () => this.fetchReport());
        });

        const tbody = document.getElementById('iss_tbody');
        if (tbody) {
            tbody.addEventListener('click', (e) => {
                const tr = e.target.closest('tr[data-idx]');
                if (!tr) return;
                const idx = parseInt(tr.dataset.idx, 10);
                if (!isNaN(idx)) this.selectRow(idx);
            });
        }

        const rootEl = document.getElementById('iss_root');
        if (rootEl) {
            rootEl.addEventListener('keydown', (e) => {
                if (e.target.closest('input, select, textarea, .iss-dd-trigger')) return;
                const navKeys = ['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', 'Home', 'End'];
                if (!navKeys.includes(e.key)) return;
                if (!this.reportData || this.reportData.length === 0) return;

                e.preventDefault();
                e.stopPropagation();

                const container = document.getElementById('iss_table_container');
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

    setupCheckboxToggles: function() {
        const ddToggles = [
            { chk: 'iss_use_item_cat', hidden: 'iss_item_cat' },
            { chk: 'iss_use_item_sub_cat', hidden: 'iss_item_sub_cat' },
            { chk: 'iss_use_cust_type', hidden: 'iss_cust_type' },
            { chk: 'iss_use_region', hidden: 'iss_region' },
            { chk: 'iss_use_sub_region', hidden: 'iss_sub_region' },
            { chk: 'iss_use_business', hidden: 'iss_business' },
            { chk: 'iss_use_dept', hidden: 'iss_dept' },
            { chk: 'iss_use_emp', hidden: 'iss_emp' }
        ];

        ddToggles.forEach(t => {
            const chk = document.getElementById(t.chk);
            if (!chk) return;
            chk.addEventListener('change', (e) => {
                this.setDropdownDisabled(t.hidden, !e.target.checked);
            });
        });

        const custChk = document.getElementById('iss_use_customer');
        if (custChk) {
            custChk.addEventListener('change', (e) => {
                const c = document.getElementById('iss_customer_code');
                const n = document.getElementById('iss_customer_name');
                if (c) c.disabled = !e.target.checked;
                if (n) n.disabled = !e.target.checked;
                if (!e.target.checked) {
                    if (c) c.value = '';
                    if (n) n.value = '';
                    const h = document.getElementById('iss_customer_id');
                    if (h) h.value = '';
                } else if (c) {
                    c.focus();
                }
            });
        }

        const dateChk = document.getElementById('iss_use_date');
        if (dateChk) {
            dateChk.addEventListener('change', (e) => {
                const df = document.getElementById('iss_date_from');
                const dt = document.getElementById('iss_date_to');
                if (df) df.disabled = !e.target.checked;
                if (dt) dt.disabled = !e.target.checked;
            });
        }
    },

    loadLookups: async function() {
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

        const [customers, cats, subCats, custTypes, regions, sectors, depts, emps] = await Promise.all([
            safeJson(`api/maintain.php?action=get_all_customers&company_id=${companyId}`),
            safeJson(`api/item_purchase_summary.php?action=get_item_categories&company_id=${companyId}`),
            safeJson(`api/item_purchase_summary.php?action=get_item_sub_categories&company_id=${companyId}`),
            safeJson(`api/maintain.php?action=get_customer_types&company_id=${companyId}`),
            safeJson(`api/maintain.php?action=get_regions&company_id=${companyId}`),
            safeJson(`api/maintain.php?action=get_sectors&company_id=${companyId}`),
            safeJson(`api/maintain.php?action=get_departments&company_id=${companyId}`),
            safeJson(`api/maintain.php?action=get_employees&company_id=${companyId}`)
        ]);

        this.customers = customers;
        this.populateCustomDropdown('iss_item_cat', cats, 'Select Item Category...');
        this.populateCustomDropdown('iss_item_sub_cat', subCats, 'Select Sub Category...');
        this.populateCustomDropdown('iss_cust_type', custTypes, 'Select Customer Type...');
        this.populateCustomDropdown('iss_region', regions, 'Select Main Region...');
        this.populateCustomDropdown('iss_sub_region', [], 'Select Sub Region...');
        this.populateCustomDropdown('iss_business', sectors, 'Select Business Sector...');
        this.populateCustomDropdown('iss_dept', depts, 'Select Department...');
        this.populateCustomDropdown('iss_emp', emps, 'Select Employee...');
    },

    loadSubRegions: async function(regionId) {
        this.populateCustomDropdown('iss_sub_region', [], 'Select Sub Region...');
        if (!regionId) return;
        try {
            const r = await fetch(`api/maintain.php?action=get_sub_regions&region_id=${regionId}`);
            if (!r.ok) return;
            const d = await r.json();
            this.populateCustomDropdown('iss_sub_region', Array.isArray(d) ? d : [], 'Select Sub Region...');
        } catch (e) {
            console.error('Failed to load sub regions:', e);
        }
    },

    selectCustomer: function(id, code, name) {
        document.getElementById('iss_customer_id').value = id;
        document.getElementById('iss_customer_code').value = code;
        document.getElementById('iss_customer_name').value = name;
        document.getElementById('iss_customer_suggest').style.display = 'none';
    },

    setupCustomerSearch: function() {
        const self = window.ItemSaleSummaryModule;
        const codeInput = document.getElementById('iss_customer_code');
        const nameInput = document.getElementById('iss_customer_name');
        const suggest = document.getElementById('iss_customer_suggest');
        const hiddenInput = document.getElementById('iss_customer_id');

        if (!codeInput || !nameInput || !suggest || !hiddenInput) return;
        let suggestIndex = -1;

        const handleSearch = (val) => {
            if (!val || val.length < 1) { suggest.style.display = 'none'; return; }
            const q = val.toLowerCase();

            const filtered = self.customers.filter(item => {
                const code = String(item.code || '').toLowerCase();
                const name = String(item.name || '').toLowerCase();
                return code.includes(q) || name.includes(q);
            }).slice(0, 25);

            if (filtered.length > 0) {
                suggestIndex = -1;
                suggest.innerHTML = filtered.map((item, idx) =>
                    `<div data-idx="${idx}">${this.escapeHtml(item.code || '')} &nbsp; ${this.escapeHtml(item.name || '')}</div>`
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

        codeInput.addEventListener('focus', function() { this.select(); handleSearch(this.value.trim()); });
        nameInput.addEventListener('focus', function() { this.select(); handleSearch(this.value.trim()); });

        const updateHighlight = (items) => {
            items.forEach((item, idx) => {
                item.classList.toggle('active', idx === suggestIndex);
                if (idx === suggestIndex) item.scrollIntoView({ block: 'nearest' });
            });
        };

        const onKeydown = (e) => {
            if (suggest.style.display === 'none' || suggest.style.display === '') return;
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

    formatNumber: function(num) {
        return parseFloat(num || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    },

    isFittingRow: function(row) {
        const ct = String(row.category_type || '').toLowerCase();
        const cn = String(row.category_name || '').toLowerCase();
        const code = String(row.item_code || '').toUpperCase();
        return ct.includes('fitting') || cn.includes('fitting') || code.startsWith('LF-');
    },

    getActiveMode: function() {
        const catChk = document.getElementById('iss_use_item_cat');
        if (catChk && catChk.checked) {
            const st = this.ddState['iss_item_cat'];
            const lbl = st && st.trigger ? (st.trigger.textContent || '').toLowerCase() : '';
            if (lbl.includes('fitting')) return 'fitting';
            if (lbl.includes('pipe')) return 'pipe';
        }
        if (this.reportData && this.reportData.length > 0) {
            let hasFitting = false;
            let hasPipe = false;
            for (let i = 0; i < this.reportData.length; i++) {
                if (this.isFittingRow(this.reportData[i])) hasFitting = true;
                else hasPipe = true;
                if (hasFitting && hasPipe) return 'mixed';
            }
            if (hasFitting) return 'fitting';
            if (hasPipe) return 'pipe';
        }
        return 'pipe';
    },

    calcRowMetrics: function(row) {
        const isFit = this.isFittingRow(row);
        const rawPcs = parseFloat(row.total_pieces) || 0;
        const rawQty = parseFloat(row.total_quantity) || 0;
        const pcsPerCtn = parseFloat(row.pcs_per_ctn) || 0;
        const unitWt = parseFloat(row.unit_weight) || 0;
        const unit = String(row.unit || '').trim().toLowerCase();

        if (isFit) {
            const ctn = rawPcs > 0 ? rawPcs : (pcsPerCtn > 0 ? rawQty / pcsPerCtn : 0);
            const pcs = (unit === 'ctn' && pcsPerCtn > 0 && Math.abs(rawQty - rawPcs) < 0.01)
                ? (rawQty * pcsPerCtn)
                : rawQty;
            const kg = unitWt > 0 ? (pcs * unitWt) : 0;
            return { isFitting: true, ctn, pcs, kg };
        }
        return { isFitting: false, ctn: null, pcs: rawPcs, kg: rawQty };
    },

    applyGridLayout: function(mode) {
        const isThreeQty = (mode === 'fitting' || mode === 'mixed');
        const colHtml = isThreeQty
            ? `<col style="width: 22px;"><col style="width: 82px;"><col style="width: 80px;"><col><col style="width: 68px;"><col style="width: 74px;"><col style="width: 74px;"><col style="width: 48px;"><col style="width: 90px;"><col style="width: 68px;"><col style="width: 68px;"><col style="width: 68px;">`
            : `<col style="width: 22px;"><col style="width: 84px;"><col style="width: 84px;"><col><col style="width: 74px;"><col style="width: 78px;"><col style="width: 52px;"><col style="width: 92px;"><col style="width: 72px;"><col style="width: 72px;"><col style="width: 72px;">`;

        ['iss_hdr_colgroup', 'iss_body_colgroup', 'iss_foot_colgroup'].forEach(id => {
            const cg = document.getElementById(id);
            if (cg) cg.innerHTML = colHtml;
        });

        const theadRow = document.getElementById('iss_thead_row');
        if (theadRow) {
            theadRow.innerHTML = isThreeQty
                ? `<th>&nbsp;</th><th>Item Code</th><th>HS Code</th><th style="text-align: left;">Item Name</th><th style="text-align: right;">CTN</th><th style="text-align: right;">PCS</th><th style="text-align: right;">KG</th><th>Unit</th><th style="text-align: right;">Amount</th><th style="text-align: right;">Min Rate</th><th style="text-align: right;">Max Rate</th><th style="text-align: right;">Avg Rate</th>`
                : `<th>&nbsp;</th><th>Item Code</th><th>HS Code</th><th style="text-align: left;">Item Name</th><th style="text-align: right;">PCS / CTN</th><th style="text-align: right;">KG</th><th>Unit</th><th style="text-align: right;">Amount</th><th style="text-align: right;">Min Rate</th><th style="text-align: right;">Max Rate</th><th style="text-align: right;">Avg Rate</th>`;
        }

        const tfootRow = document.getElementById('iss_tfoot_row');
        if (tfootRow) {
            tfootRow.innerHTML = isThreeQty
                ? `<td>&nbsp;</td><td>&nbsp;</td><td>&nbsp;</td><td style="text-align: right; font-style: italic;">Totals</td><td style="text-align: right; background: #ffffff;" id="iss_tot_ctn">0.00</td><td style="text-align: right; background: #ffffff;" id="iss_tot_pcs">0.00</td><td style="text-align: right; background: #ffffff;" id="iss_tot_kg">0.00</td><td>&nbsp;</td><td style="text-align: right; background: #ffffff;" id="iss_tot_amt">0.00</td><td>&nbsp;</td><td>&nbsp;</td><td>&nbsp;</td>`
                : `<td>&nbsp;</td><td>&nbsp;</td><td>&nbsp;</td><td style="text-align: right; font-style: italic;">Totals</td><td style="text-align: right; background: #ffffff;" id="iss_tot_pcs">0.00</td><td style="text-align: right; background: #ffffff;" id="iss_tot_kg">0.00</td><td>&nbsp;</td><td style="text-align: right; background: #ffffff;" id="iss_tot_amt">0.00</td><td>&nbsp;</td><td>&nbsp;</td><td>&nbsp;</td>`;
        }
    },

    fetchReport: async function() {
        const session = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
        const companyId = window.selectedCompanyId || session.company_id || 1;

        let query = `api/item_sale_summary.php?action=get_data&company_id=${companyId}`;

        const invType = document.querySelector('#iss_root input[name="iss_inv_type"]:checked');
        if (invType) query += `&invoice_type_filter=${encodeURIComponent(invType.value)}`;

        if (document.getElementById('iss_use_item_cat').checked) {
            const v = document.getElementById('iss_item_cat').value;
            if (v) query += `&item_category_id=${encodeURIComponent(v)}`;
        }
        if (document.getElementById('iss_use_item_sub_cat').checked) {
            const v = document.getElementById('iss_item_sub_cat').value;
            if (v) query += `&item_sub_category_id=${encodeURIComponent(v)}`;
        }
        if (document.getElementById('iss_use_cust_type').checked) {
            const v = document.getElementById('iss_cust_type').value;
            if (v) query += `&customer_type_id=${encodeURIComponent(v)}`;
        }
        if (document.getElementById('iss_use_customer').checked) {
            const v = document.getElementById('iss_customer_id').value;
            if (v) query += `&customer_coa_id=${encodeURIComponent(v)}`;
        }
        if (document.getElementById('iss_use_region').checked) {
            const v = document.getElementById('iss_region').value;
            if (v) query += `&region_id=${encodeURIComponent(v)}`;
        }
        if (document.getElementById('iss_use_sub_region').checked) {
            const v = document.getElementById('iss_sub_region').value;
            if (v) query += `&sub_region_id=${encodeURIComponent(v)}`;
        }
        if (document.getElementById('iss_use_business').checked) {
            const v = document.getElementById('iss_business').value;
            if (v) query += `&business_sector_id=${encodeURIComponent(v)}`;
        }
        if (document.getElementById('iss_use_dept').checked) {
            const v = document.getElementById('iss_dept').value;
            if (v) query += `&department_id=${encodeURIComponent(v)}`;
        }
        if (document.getElementById('iss_use_emp').checked) {
            const v = document.getElementById('iss_emp').value;
            if (v) query += `&employee_id=${encodeURIComponent(v)}`;
        }
        if (document.getElementById('iss_use_date').checked) {
            query += `&from_date=${encodeURIComponent(document.getElementById('iss_date_from').value)}&to_date=${encodeURIComponent(document.getElementById('iss_date_to').value)}`;
        }

        try {
            const res = await fetch(query);
            if (res.ok) {
                const result = await res.json();
                if (result.error) {
                    alert(result.message);
                } else {
                    this.reportData = result.data || [];
                    this.renderTable();
                }
            }
        } catch (e) {
            console.error(e);
            alert('Error fetching data');
        }
    },

    renderTable: function() {
        const tbody = document.getElementById('iss_tbody');
        if (!tbody) return;
        this.selectedIndex = -1;

        const mode = this.getActiveMode();
        const isThreeQty = (mode === 'fitting' || mode === 'mixed');
        this.applyGridLayout(mode);

        let t_ctn = 0, t_pcs = 0, t_kg = 0, t_amt = 0;

        if (!this.reportData || this.reportData.length === 0) {
            tbody.innerHTML = `<tr><td colspan="${isThreeQty ? 12 : 11}" style="text-align: center; padding: 12px; color: #64748b;">No records found</td></tr>`;
            return;
        }

        const rowsHtml = new Array(this.reportData.length);
        for (let idx = 0; idx < this.reportData.length; idx++) {
            const row = this.reportData[idx];
            const m = this.calcRowMetrics(row);
            const amt = parseFloat(row.total_amount) || 0;
            const min = parseFloat(row.min_rate) || 0;
            const max = parseFloat(row.max_rate) || 0;
            const avg = parseFloat(row.avg_rate) || 0;

            if (m.ctn !== null) t_ctn += m.ctn;
            t_pcs += m.pcs;
            t_kg += m.kg;
            t_amt += amt;

            const qtyCols = isThreeQty
                ? `<td style="text-align: right;">${m.ctn === null ? '-' : this.formatNumber(m.ctn)}</td>
                   <td style="text-align: right;">${this.formatNumber(m.pcs)}</td>
                   <td style="text-align: right;">${this.formatNumber(m.kg)}</td>`
                : `<td style="text-align: right;">${this.formatNumber(m.pcs)}</td>
                   <td style="text-align: right;">${this.formatNumber(m.kg)}</td>`;

            rowsHtml[idx] = `
                <tr data-idx="${idx}">
                    <td style="text-align: center;"><span class="iss-row-pointer"></span></td>
                    <td style="text-align: center;">${this.escapeHtml(row.item_code || '')}</td>
                    <td style="text-align: center;">${this.escapeHtml(row.hs_code || '')}</td>
                    <td style="text-align: left;" title="${this.escapeHtml(row.item_name || '')}">${this.escapeHtml(row.item_name || '')}</td>
                    ${qtyCols}
                    <td style="text-align: center;">${this.escapeHtml(row.unit || '')}</td>
                    <td style="text-align: right;">${this.formatNumber(amt)}</td>
                    <td style="text-align: right;">${this.formatNumber(min)}</td>
                    <td style="text-align: right;">${this.formatNumber(max)}</td>
                    <td style="text-align: right;">${this.formatNumber(avg)}</td>
                </tr>
            `;
        }

        tbody.innerHTML = rowsHtml.join('');
        if (document.getElementById('iss_tot_ctn')) document.getElementById('iss_tot_ctn').textContent = this.formatNumber(t_ctn);
        if (document.getElementById('iss_tot_pcs')) document.getElementById('iss_tot_pcs').textContent = this.formatNumber(t_pcs);
        if (document.getElementById('iss_tot_kg')) document.getElementById('iss_tot_kg').textContent = this.formatNumber(t_kg);
        if (document.getElementById('iss_tot_amt')) document.getElementById('iss_tot_amt').textContent = this.formatNumber(t_amt);
    },

    selectRow: function(index) {
        const tbody = document.getElementById('iss_tbody');
        if (!tbody) return;

        const prev = tbody.querySelector('tr.selected');
        if (prev) prev.classList.remove('selected');

        const target = tbody.querySelector(`tr[data-idx="${index}"]`);
        if (target) {
            target.classList.add('selected');
            this.selectedIndex = index;
            target.scrollIntoView({ block: 'nearest' });
            const rootEl = document.getElementById('iss_root');
            if (rootEl && document.activeElement !== rootEl) {
                rootEl.focus({ preventScroll: true });
            }
        }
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
        } catch (e) { console.error('Could not fetch company info:', e); }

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
        if (document.getElementById('iss_use_date').checked) {
            const f = document.getElementById('iss_date_from').value;
            const t = document.getElementById('iss_date_to').value;
            if (f || t) periodStr = `${f || 'Start'} to ${t || 'End'}`;
        }

        const invType = document.querySelector('#iss_root input[name="iss_inv_type"]:checked');
        const invLabel = invType ? (invType.value === 'tax' ? 'Sales Tax Invoices' : invType.value === 'non_tax' ? 'Sale Invoices (Non Tax)' : 'All Sales') : 'All Sales';

        const mode = this.getActiveMode();
        const isThreeQty = (mode === 'fitting' || mode === 'mixed');

        let t_ctn = 0, t_pcs = 0, t_kg = 0, t_amt = 0;
        const rowsHtml = this.reportData.map(row => {
            const m = this.calcRowMetrics(row);
            const amt = parseFloat(row.total_amount) || 0;
            if (m.ctn !== null) t_ctn += m.ctn;
            t_pcs += m.pcs; t_kg += m.kg; t_amt += amt;

            const qtyCols = isThreeQty
                ? `<td style="text-align: right;">${m.ctn === null ? '-' : this.formatNumber(m.ctn)}</td>
                   <td style="text-align: right;">${this.formatNumber(m.pcs)}</td>
                   <td style="text-align: right;">${this.formatNumber(m.kg)}</td>`
                : `<td style="text-align: right;">${this.formatNumber(m.pcs)}</td>
                   <td style="text-align: right;">${this.formatNumber(m.kg)}</td>`;

            return `
                <tr>
                    <td style="text-align: center;">${this.escapeHtml(row.item_code || '')}</td>
                    <td style="text-align: center;">${this.escapeHtml(row.hs_code || '')}</td>
                    <td style="text-align: left;">${this.escapeHtml(row.item_name || '')}</td>
                    ${qtyCols}
                    <td style="text-align: center;">${this.escapeHtml(row.unit || '')}</td>
                    <td style="text-align: right;">${this.formatNumber(amt)}</td>
                    <td style="text-align: right;">${this.formatNumber(row.min_rate)}</td>
                    <td style="text-align: right;">${this.formatNumber(row.max_rate)}</td>
                    <td style="text-align: right;">${this.formatNumber(row.avg_rate)}</td>
                </tr>
            `;
        }).join('');

        const headQtyCols = isThreeQty
            ? `<th style="text-align: right;">CTN</th><th style="text-align: right;">PCS</th><th style="text-align: right;">KG</th>`
            : `<th style="text-align: right;">PCS / CTN</th><th style="text-align: right;">KG</th>`;
        const footQtyCols = isThreeQty
            ? `<td style="text-align: right;">${this.formatNumber(t_ctn)}</td><td style="text-align: right;">${this.formatNumber(t_pcs)}</td><td style="text-align: right;">${this.formatNumber(t_kg)}</td>`
            : `<td style="text-align: right;">${this.formatNumber(t_pcs)}</td><td style="text-align: right;">${this.formatNumber(t_kg)}</td>`;

        const printWin = window.open('', '_blank');
        printWin.document.write(`
            <!DOCTYPE html>
            <html>
            <head>
                <title>Item Sale Summary</title>
                <style>
                    body { font-family: Arial, sans-serif; font-size: 10px; margin: 16px; }
                    @page { size: landscape; margin: 10mm; }
                    .hdr { display: flex; align-items: center; justify-content: space-between; margin-bottom: 10px; padding-bottom: 6px; border-bottom: 2px solid ${themePrimary}; }
                    .hdr-left { width: 110px; text-align: left; }
                    .hdr-center { flex: 1; text-align: center; }
                    .hdr-right { width: 110px; text-align: right; }
                    .hdr h1 { margin: 0; font-size: 16px; color: ${themePrimary}; }
                    .hdr h2 { margin: 4px 0 0; font-size: 13px; color: #444; }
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
                        <h2>Item Sale Summary (${this.escapeHtml(invLabel)})</h2>
                        <div style="font-size:11px; color:#555; margin-top:2px;">Period: ${this.escapeHtml(periodStr)}</div>
                    </div>
                    <div class="hdr-right"></div>
                </div>
                <table>
                    <thead>
                        <tr>
                            <th>Item Code</th>
                            <th>HS Code</th>
                            <th style="text-align: left;">Item Name</th>
                            ${headQtyCols}
                            <th>Unit</th>
                            <th style="text-align: right;">Amount</th>
                            <th style="text-align: right;">Min Rate</th>
                            <th style="text-align: right;">Max Rate</th>
                            <th style="text-align: right;">Avg Rate</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${rowsHtml}
                    </tbody>
                    <tfoot>
                        <tr class="tot-row">
                            <td colspan="3" style="text-align: right;">Totals</td>
                            ${footQtyCols}
                            <td></td>
                            <td style="text-align: right;">${this.formatNumber(t_amt)}</td>
                            <td colspan="3"></td>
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

    exportExcel: function() {
        if (!this.reportData || this.reportData.length === 0) {
            alert('No data to export.');
            return;
        }

        const mode = this.getActiveMode();
        const isThreeQty = (mode === 'fitting' || mode === 'mixed');

        let csv = isThreeQty
            ? 'Item Code,HS Code,Item Name,CTN,PCS,KG,Unit,Amount,Min Rate,Max Rate,Avg Rate\n'
            : 'Item Code,HS Code,Item Name,PCS / CTN,KG,Unit,Amount,Min Rate,Max Rate,Avg Rate\n';
        let t_ctn = 0, t_pcs = 0, t_kg = 0, t_amt = 0;

        this.reportData.forEach(row => {
            const m = this.calcRowMetrics(row);
            const amt = parseFloat(row.total_amount) || 0;
            if (m.ctn !== null) t_ctn += m.ctn;
            t_pcs += m.pcs; t_kg += m.kg; t_amt += amt;

            const safeName = String(row.item_name || '').replace(/"/g, '""');
            const qtyCsv = isThreeQty
                ? `${m.ctn === null ? '0.00' : m.ctn.toFixed(2)},${m.pcs.toFixed(2)},${m.kg.toFixed(2)}`
                : `${m.pcs.toFixed(2)},${m.kg.toFixed(2)}`;
            csv += `"${row.item_code || ''}","${row.hs_code || ''}","${safeName}",${qtyCsv},"${row.unit || ''}",${amt.toFixed(2)},${parseFloat(row.min_rate || 0).toFixed(2)},${parseFloat(row.max_rate || 0).toFixed(2)},${parseFloat(row.avg_rate || 0).toFixed(2)}\n`;
        });

        csv += isThreeQty
            ? `,,"Totals",${t_ctn.toFixed(2)},${t_pcs.toFixed(2)},${t_kg.toFixed(2)},,${t_amt.toFixed(2)},,,\n`
            : `,,"Totals",${t_pcs.toFixed(2)},${t_kg.toFixed(2)},,${t_amt.toFixed(2)},,,\n`;

        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `Item_Sale_Summary_${this.getLocalDateStr()}.csv`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
    }
};

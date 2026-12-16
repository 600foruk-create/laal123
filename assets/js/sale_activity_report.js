window.SaleActivityReport = {
    companyId: window.selectedCompanyId || (JSON.parse(localStorage.getItem('softifyx_session') || '{}')).company_id || 1,
    isInitialized: false,
    reportData: [],
    detailData: [],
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
        const marker = document.getElementById('sar_date_from');
        if (marker && marker.dataset.sarBound === '1') return;
        if (marker) marker.dataset.sarBound = '1';

        this.companyId = window.selectedCompanyId || (JSON.parse(localStorage.getItem('softifyx_session') || '{}')).company_id || 1;
        this.initCustomDropdowns();
        this.bindEvents();
        this.loadDropdowns();
        this.setupCustomerSuggest();

        const strDate = this.getLocalDateStr();
        document.getElementById('sar_date_from').value = strDate;
        document.getElementById('sar_date_to').value = strDate;

        this.isInitialized = true;
    },

    initCustomDropdowns: function() {
        const configs = [
            { ddId: 'sar_cust_type_dd', hiddenId: 'sar_cust_type', placeholder: 'Select Customer Type...' },
            { ddId: 'sar_emp_dd', hiddenId: 'sar_emp', placeholder: 'Select Employee...' }
        ];

        configs.forEach(cfg => {
            const root = document.getElementById(cfg.ddId);
            if (!root) return;
            const trigger = root.querySelector('.sar-dd-trigger');
            const search = root.querySelector('.sar-dd-search');
            const list = root.querySelector('.sar-dd-list');
            const hidden = document.getElementById(cfg.hiddenId);

            this.ddState[cfg.hiddenId] = {
                root,
                trigger,
                search,
                list,
                hidden,
                placeholder: cfg.placeholder,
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
                    if (!root.classList.contains('open')) {
                        trigger.click();
                    }
                }
            });

            search.addEventListener('input', () => {
                this.renderDropdownList(cfg.hiddenId, search.value);
            });

            search.addEventListener('keydown', (e) => {
                const visibleItems = Array.from(list.querySelectorAll('.sar-dd-item'));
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
                const itemEl = e.target.closest('.sar-dd-item');
                if (!itemEl) return;
                const val = itemEl.dataset.value || '';
                const label = itemEl.dataset.label || cfg.placeholder;
                hidden.value = val;
                trigger.textContent = label;
                root.classList.remove('open');
                this.renderDropdownList(cfg.hiddenId, '');
            });
        });

        if (!window._sarDdGlobalClick) {
            window._sarDdGlobalClick = true;
            document.addEventListener('click', (e) => {
                if (!e.target.closest('.sar-dd')) {
                    document.querySelectorAll('.sar-dd.open').forEach(dd => dd.classList.remove('open'));
                }
            });
        }
    },

    closeAllDropdowns: function() {
        document.querySelectorAll('#sar_root .sar-dd.open').forEach(dd => dd.classList.remove('open'));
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

        let html = `<div class="sar-dd-item${curVal === '' ? ' selected' : ''}" data-value="" data-label="${this.escapeHtml(st.placeholder)}">${this.escapeHtml(st.placeholder)}</div>`;
        for (let i = 0; i < filtered.length; i++) {
            const it = filtered[i];
            const sel = it.value === curVal ? ' selected' : '';
            html += `<div class="sar-dd-item${sel}" data-value="${this.escapeHtml(it.value)}" data-label="${this.escapeHtml(it.label)}">${this.escapeHtml(it.label)}</div>`;
        }
        st.list.innerHTML = html;
    },

    bindEvents: function() {
        document.getElementById('sar_use_cust_type').addEventListener('change', (e) => {
            this.setDropdownDisabled('sar_cust_type', !e.target.checked);
        });
        document.getElementById('sar_use_customer').addEventListener('change', (e) => {
            const codeIn = document.getElementById('sar_customer_code');
            const nameIn = document.getElementById('sar_customer_name');
            codeIn.disabled = !e.target.checked;
            nameIn.disabled = !e.target.checked;
            if (!e.target.checked) {
                codeIn.value = '';
                nameIn.value = '';
                document.getElementById('sar_customer_id').value = '';
            }
        });
        document.getElementById('sar_use_emp').addEventListener('change', (e) => {
            this.setDropdownDisabled('sar_emp', !e.target.checked);
        });
        document.getElementById('sar_use_date').addEventListener('change', (e) => {
            document.getElementById('sar_date_from').disabled = !e.target.checked;
            document.getElementById('sar_date_to').disabled = !e.target.checked;
        });

        // Main table delegation
        const mainTbody = document.getElementById('sar_tbody');
        mainTbody.addEventListener('click', (e) => {
            const tr = e.target.closest('tr[data-idx]');
            if (!tr) return;
            this.selectMainRow(tr);
        });

        // Detail table delegation
        const detailTbody = document.getElementById('sar_detail_tbody');
        detailTbody.addEventListener('click', (e) => {
            const tr = e.target.closest('tr[data-idx]');
            if (!tr) return;
            const prev = detailTbody.querySelector('tr.selected');
            if (prev) prev.classList.remove('selected');
            tr.classList.add('selected');
        });
        detailTbody.addEventListener('dblclick', (e) => {
            const tr = e.target.closest('tr[data-idx]');
            if (!tr) return;
            const idx = parseInt(tr.dataset.idx, 10);
            const row = this.detailData[idx];
            if (row) this.drillDown(row.voucher_no, row.trans_type, row.record_id);
        });

        // Wrapper-scoped keyboard navigation
        const rootEl = document.getElementById('sar_root');
        if (rootEl) {
            rootEl.addEventListener('keydown', (e) => {
                if (e.target.closest('input, select, textarea, .sar-dd-trigger')) return;
                if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp' && e.key !== 'Enter') return;

                const rows = Array.from(mainTbody.querySelectorAll('tr[data-idx]'));
                if (!rows.length) return;
                const curIdx = rows.findIndex(r => r.classList.contains('selected'));

                if (e.key === 'ArrowDown') {
                    e.preventDefault();
                    const nextIdx = curIdx < rows.length - 1 ? curIdx + 1 : 0;
                    this.selectMainRow(rows[nextIdx]);
                    rows[nextIdx].scrollIntoView({ block: 'nearest' });
                } else if (e.key === 'ArrowUp') {
                    e.preventDefault();
                    const prevIdx = curIdx > 0 ? curIdx - 1 : rows.length - 1;
                    this.selectMainRow(rows[prevIdx]);
                    rows[prevIdx].scrollIntoView({ block: 'nearest' });
                } else if (e.key === 'Enter' && curIdx >= 0) {
                    e.preventDefault();
                    const idx = parseInt(rows[curIdx].dataset.idx, 10);
                    const row = this.reportData[idx];
                    if (row) this.drillDown(row.serial_no, 'Sale Invoice', null);
                }
            });
        }
    },

    selectMainRow: function(tr) {
        const tbody = document.getElementById('sar_tbody');
        const prev = tbody.querySelector('tr.selected');
        if (prev) prev.classList.remove('selected');
        tr.classList.add('selected');
        const idx = parseInt(tr.dataset.idx, 10);
        const row = this.reportData[idx];
        if (row) {
            this.fetchDetails(row.serial_no, row.customer_coa_id);
        }
    },

    async loadDropdowns() {
        const safeJson = async (url) => {
            try {
                const r = await fetch(url);
                if (!r.ok) return [];
                const d = await r.json();
                return Array.isArray(d) ? d : [];
            } catch (e) {
                console.error('Lookup load error:', url, e);
                return [];
            }
        };

        const [custTypes, employees, customers] = await Promise.all([
            safeJson(`api/maintain.php?action=get_customer_types&company_id=${this.companyId}`),
            safeJson(`api/maintain.php?action=get_employees&company_id=${this.companyId}`),
            safeJson(`api/maintain.php?action=get_all_customers&company_id=${this.companyId}`)
        ]);

        this.customers = customers;
        this.populateCustomDropdown('sar_cust_type', custTypes, 'Select Customer Type...');
        this.populateCustomDropdown('sar_emp', employees, 'Select Employee...');
    },

    setupCustomerSuggest() {
        const codeInput = document.getElementById('sar_customer_code');
        const nameInput = document.getElementById('sar_customer_name');
        const suggest = document.getElementById('sar_customer_suggest');
        const hiddenInput = document.getElementById('sar_customer_id');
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

        const handleSearch = (val) => {
            if (!val || val.length < 1) { suggest.style.display = 'none'; return; }
            const q = val.toLowerCase();
            const filtered = this.customers.filter(c =>
                (c.code && c.code.toLowerCase().includes(q)) ||
                (c.name && c.name.toLowerCase().includes(q))
            ).slice(0, 50);

            if (filtered.length > 0) {
                suggest.innerHTML = filtered.map(c =>
                    `<div data-id="${this.escapeHtml(c.id)}" data-code="${this.escapeHtml(c.code || '')}" data-name="${this.escapeHtml(c.name || '')}">${this.escapeHtml(c.code || '')} - ${this.escapeHtml(c.name || '')}</div>`
                ).join('');
                suggest.style.display = 'block';
                suggestIndex = -1;
            } else {
                suggest.style.display = 'none';
            }
        };

        const handleKeyDown = (e) => {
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
                const target = items[suggestIndex >= 0 ? suggestIndex : 0];
                if (target) target.click();
            } else if (e.key === 'Escape') {
                suggest.style.display = 'none';
            }
        };

        codeInput.addEventListener('input', (e) => handleSearch(e.target.value));
        nameInput.addEventListener('input', (e) => handleSearch(e.target.value));
        codeInput.addEventListener('keydown', handleKeyDown);
        nameInput.addEventListener('keydown', handleKeyDown);

        suggest.addEventListener('click', (e) => {
            const div = e.target.closest('div');
            if (div) {
                codeInput.value = div.dataset.code;
                nameInput.value = div.dataset.name;
                hiddenInput.value = div.dataset.id;
                suggest.style.display = 'none';
            }
        });

        if (!window._sarDocClickBound) {
            window._sarDocClickBound = true;
            document.addEventListener('click', (e) => {
                const cInp = document.getElementById('sar_customer_code');
                const nInp = document.getElementById('sar_customer_name');
                const sug = document.getElementById('sar_customer_suggest');
                if (sug && (!cInp || !cInp.contains(e.target)) && (!nInp || !nInp.contains(e.target)) && !sug.contains(e.target)) {
                    sug.style.display = 'none';
                }
            });
        }
    },

    async fetchReport() {
        let url = `api/sale_activity_report.php?action=get_data&company_id=${this.companyId}`;

        if (document.getElementById('sar_use_cust_type').checked) {
            const val = document.getElementById('sar_cust_type').value;
            if (val) url += `&customer_type_id=${encodeURIComponent(val)}`;
        }
        if (document.getElementById('sar_use_customer').checked) {
            const custId = document.getElementById('sar_customer_id').value;
            if (!custId) { alert('Please select a valid customer.'); return; }
            url += `&customer_id=${encodeURIComponent(custId)}`;
        }
        if (document.getElementById('sar_use_emp').checked) {
            const val = document.getElementById('sar_emp').value;
            if (val) url += `&employee_id=${encodeURIComponent(val)}`;
        }
        if (document.getElementById('sar_use_date').checked) {
            url += `&date_from=${encodeURIComponent(document.getElementById('sar_date_from').value)}`;
            url += `&date_to=${encodeURIComponent(document.getElementById('sar_date_to').value)}`;
        }

        try {
            const resp = await fetch(url);
            if (!resp.ok) throw new Error('API failed');
            const data = await resp.json();
            this.reportData = Array.isArray(data) ? data : [];
            this.renderTable();
            this.clearDetailTable();
        } catch (err) {
            console.error('Fetch report error:', err);
            alert('Error fetching report data');
        }
    },

    async fetchDetails(invoiceNo, customerCoaId) {
        const url = `api/sale_activity_report.php?action=get_details&company_id=${this.companyId}&invoice_no=${encodeURIComponent(invoiceNo)}&coa_id=${encodeURIComponent(customerCoaId)}`;
        try {
            const resp = await fetch(url);
            if (!resp.ok) throw new Error('API failed');
            const data = await resp.json();
            this.detailData = Array.isArray(data) ? data : [];
            this.renderDetailTable();
        } catch (err) {
            console.error('Fetch details error:', err);
        }
    },

    formatNumber(num) {
        if (!num) return '0.00';
        return parseFloat(num).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    },

    renderTable() {
        const tbody = document.getElementById('sar_tbody');
        let t_inv = 0, t_rec = 0, t_ret = 0, t_wht = 0, t_fld = 0, t_stx = 0, t_adv = 0, t_dsc = 0, t_bal = 0;

        if (!this.reportData || this.reportData.length === 0) {
            tbody.innerHTML = '<tr><td colspan="13" style="text-align: center; padding: 12px; color: #64748b;">No records found</td></tr>';
            this.updateTotals(t_inv, t_rec, t_ret, t_wht, t_fld, t_stx, t_adv, t_dsc, t_bal);
            return;
        }

        const rowsHtml = new Array(this.reportData.length);
        for (let idx = 0; idx < this.reportData.length; idx++) {
            const row = this.reportData[idx];
            const inv = parseFloat(row.invoice_amount) || 0;
            const rec = parseFloat(row.amt_received) || 0;
            const ret = parseFloat(row.sale_returns) || 0;
            const wht = parseFloat(row.wh_tax) || 0;
            const fld = parseFloat(row.flood_tax) || 0;
            const stx = parseFloat(row.sales_tax) || 0;
            const adv = parseFloat(row.advance_adjusted) || 0;
            const dsc = parseFloat(row.discount) || 0;
            const bal = inv - rec - ret - wht - fld - stx - adv - dsc;

            t_inv += inv; t_rec += rec; t_ret += ret; t_wht += wht;
            t_fld += fld; t_stx += stx; t_adv += adv; t_dsc += dsc; t_bal += bal;

            rowsHtml[idx] = `
                <tr data-idx="${idx}">
                    <td style="text-align: center;"><div class="sar-row-pointer"></div></td>
                    <td style="text-align: center;">${this.escapeHtml(row.serial_no || '')}</td>
                    <td style="text-align: center;">${this.escapeHtml(row.formatted_date || '')}</td>
                    <td style="text-align: left;" title="${this.escapeHtml(row.customer_name || '')}">${this.escapeHtml(row.customer_name || '')}</td>
                    <td style="text-align: right;">${this.formatNumber(inv)}</td>
                    <td style="text-align: right;">${this.formatNumber(rec)}</td>
                    <td style="text-align: right;">${this.formatNumber(ret)}</td>
                    <td style="text-align: right;">${this.formatNumber(wht)}</td>
                    <td style="text-align: right;">${this.formatNumber(fld)}</td>
                    <td style="text-align: right;">${this.formatNumber(stx)}</td>
                    <td style="text-align: right;">${this.formatNumber(adv)}</td>
                    <td style="text-align: right;">${this.formatNumber(dsc)}</td>
                    <td style="text-align: right;">${this.formatNumber(bal)}</td>
                </tr>
            `;
        }

        tbody.innerHTML = rowsHtml.join('');
        this.updateTotals(t_inv, t_rec, t_ret, t_wht, t_fld, t_stx, t_adv, t_dsc, t_bal);
    },

    renderDetailTable() {
        const tbody = document.getElementById('sar_detail_tbody');
        let t_inv = 0, t_rec = 0, t_ret = 0, t_wht = 0, t_fld = 0, t_stx = 0, t_adv = 0, t_dsc = 0;

        if (!this.detailData || this.detailData.length === 0) {
            tbody.innerHTML = '<tr><td colspan="12" style="text-align: center; padding: 10px; color: #64748b;">No details found</td></tr>';
            this.updateDetailTotals(t_inv, t_rec, t_ret, t_wht, t_fld, t_stx, t_adv, t_dsc);
            return;
        }

        const rowsHtml = new Array(this.detailData.length);
        for (let idx = 0; idx < this.detailData.length; idx++) {
            const row = this.detailData[idx];
            const inv = parseFloat(row.invoice_amount) || 0;
            const rec = parseFloat(row.amt_received) || 0;
            const ret = parseFloat(row.sale_returns) || 0;
            const wht = parseFloat(row.wh_tax) || 0;
            const fld = parseFloat(row.flood_tax) || 0;
            const stx = parseFloat(row.sales_tax) || 0;
            const adv = parseFloat(row.adv_adj) || 0;
            const dsc = parseFloat(row.discount) || 0;

            t_inv += inv; t_rec += rec; t_ret += ret; t_wht += wht;
            t_fld += fld; t_stx += stx; t_adv += adv; t_dsc += dsc;

            rowsHtml[idx] = `
                <tr data-idx="${idx}">
                    <td style="text-align: center;"><div class="sar-row-pointer"></div></td>
                    <td style="text-align: left;">${this.escapeHtml(row.trans_type || '')}</td>
                    <td style="text-align: center;">${this.escapeHtml(row.voucher_no || '')}</td>
                    <td style="text-align: center;">${this.escapeHtml(row.formatted_date || '')}</td>
                    <td style="text-align: right;">${this.formatNumber(inv)}</td>
                    <td style="text-align: right;">${this.formatNumber(rec)}</td>
                    <td style="text-align: right;">${this.formatNumber(ret)}</td>
                    <td style="text-align: right;">${this.formatNumber(wht)}</td>
                    <td style="text-align: right;">${this.formatNumber(fld)}</td>
                    <td style="text-align: right;">${this.formatNumber(stx)}</td>
                    <td style="text-align: right;">${this.formatNumber(adv)}</td>
                    <td style="text-align: right;">${this.formatNumber(dsc)}</td>
                </tr>
            `;
        }

        tbody.innerHTML = rowsHtml.join('');
        this.updateDetailTotals(t_inv, t_rec, t_ret, t_wht, t_fld, t_stx, t_adv, t_dsc);
    },

    clearDetailTable() {
        document.getElementById('sar_detail_tbody').innerHTML = '';
        this.detailData = [];
        this.updateDetailTotals(0, 0, 0, 0, 0, 0, 0, 0);
    },

    updateTotals(inv, rec, ret, wht, fld, stx, adv, dsc, bal) {
        document.getElementById('sar_tot_inv').textContent = this.formatNumber(inv);
        document.getElementById('sar_tot_rec').textContent = this.formatNumber(rec);
        document.getElementById('sar_tot_ret').textContent = this.formatNumber(ret);
        document.getElementById('sar_tot_wht').textContent = this.formatNumber(wht);
        document.getElementById('sar_tot_fld').textContent = this.formatNumber(fld);
        document.getElementById('sar_tot_stx').textContent = this.formatNumber(stx);
        document.getElementById('sar_tot_adv').textContent = this.formatNumber(adv);
        document.getElementById('sar_tot_dsc').textContent = this.formatNumber(dsc);
        document.getElementById('sar_tot_bal').textContent = this.formatNumber(bal);
    },

    updateDetailTotals(inv, rec, ret, wht, fld, stx, adv, dsc) {
        document.getElementById('sar_dt_inv').textContent = this.formatNumber(inv);
        document.getElementById('sar_dt_rec').textContent = this.formatNumber(rec);
        document.getElementById('sar_dt_ret').textContent = this.formatNumber(ret);
        document.getElementById('sar_dt_wht').textContent = this.formatNumber(wht);
        document.getElementById('sar_dt_fld').textContent = this.formatNumber(fld);
        document.getElementById('sar_dt_stx').textContent = this.formatNumber(stx);
        document.getElementById('sar_dt_adv').textContent = this.formatNumber(adv);
        document.getElementById('sar_dt_dsc').textContent = this.formatNumber(dsc);
    },

    async drillDown(voucherNoStr, transType, recordId) {
        if (!voucherNoStr) return;

        let type = '';
        let serialNo = voucherNoStr;

        if (transType === 'Sale Invoice' || transType === 'SI') {
            type = 'SI';
        } else if (transType === 'Sale Return') {
            type = 'SR';
        } else if (transType === 'Cash Receipt') {
            type = 'CRV';
            serialNo = String(voucherNoStr).replace('CRV ', '');
        } else if (transType === 'Bank Receipt') {
            type = 'BRV';
            serialNo = String(voucherNoStr).replace('BRV ', '');
        }

        if (type === 'SI') {
            window.openModularPopup('Navigation/Sales/sale_invoice.html', 'fa-file-invoice', 'Sale Invoice', async () => {
                try {
                    if (window.SIModule && window.SIModule.init) await window.SIModule.init();
                    const url = recordId
                        ? `api/sale_invoice.php?action=get_invoice&id=${recordId}&company_id=${this.companyId}`
                        : `api/sale_invoice.php?action=get_invoice&serial_no=${serialNo}&company_id=${this.companyId}`;
                    fetch(url)
                        .then(r => r.json())
                        .then(d => { if (d && d.id && window.SIModule) window.SIModule.loadInvoiceData(d); });
                } catch (e) { console.error('Drilldown error:', e); }
            }, 'Sale Invoices', true, true);
        } else if (type === 'SR') {
            window.openModularPopup('Navigation/Sales/sale_return.html', 'fa-undo', 'Sale Return', async () => {
                try {
                    if (window.SRModule && window.SRModule.init) await window.SRModule.init();
                    const url = recordId
                        ? `api/sale_return.php?action=get_return&id=${recordId}&company_id=${this.companyId}`
                        : `api/sale_return.php?action=get_return&serial_no=${serialNo}&company_id=${this.companyId}`;
                    fetch(url)
                        .then(r => r.json())
                        .then(d => { if (d && d.id && window.SRModule) window.SRModule.fillForm(d); });
                } catch (e) { console.error('Drilldown error:', e); }
            }, 'Sale Return', true, true);
        } else if (type === 'CRV') {
            window.openModularPopup('Navigation/Sales/cash_receipts.html', 'fa-file-invoice-dollar', 'Cash Receipt', async () => {
                try {
                    if (window.CRModule && window.CRModule.init) await window.CRModule.init();
                    const url = recordId
                        ? `api/cash_receipts.php?action=get&id=${recordId}&company_id=${this.companyId}`
                        : `api/cash_receipts.php?action=get&serial_no=${serialNo}&company_id=${this.companyId}`;
                    fetch(url)
                        .then(r => r.json())
                        .then(d => { if (d && d.id && window.CRModule) window.CRModule.loadData(d); });
                } catch (e) { console.error('Drilldown error:', e); }
            }, 'Cash Receipts', true, true);
        } else if (type === 'BRV') {
            window.openModularPopup('Navigation/Sales/bank_receipts.html', 'fa-file-invoice-dollar', 'Bank Receipt', async () => {
                try {
                    if (window.BRModule && window.BRModule.init) await window.BRModule.init();
                    const url = recordId
                        ? `api/bank_receipts.php?action=get&id=${recordId}&company_id=${this.companyId}`
                        : `api/bank_receipts.php?action=get&serial_no=${serialNo}&company_id=${this.companyId}`;
                    fetch(url)
                        .then(r => r.json())
                        .then(d => { if (d && d.id && window.BRModule) window.BRModule.loadData(d); });
                } catch (e) { console.error('Drilldown error:', e); }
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

        let t_inv = 0, t_rec = 0, t_ret = 0, t_wht = 0, t_fld = 0, t_stx = 0, t_adv = 0, t_dsc = 0, t_bal = 0;

        const rows = this.reportData.map(row => {
            const inv = parseFloat(row.invoice_amount) || 0;
            const rec = parseFloat(row.amt_received) || 0;
            const ret = parseFloat(row.sale_returns) || 0;
            const wht = parseFloat(row.wh_tax) || 0;
            const fld = parseFloat(row.flood_tax) || 0;
            const stx = parseFloat(row.sales_tax) || 0;
            const adv = parseFloat(row.advance_adjusted) || 0;
            const dsc = parseFloat(row.discount) || 0;
            const bal = inv - rec - ret - wht - fld - stx - adv - dsc;

            t_inv += inv; t_rec += rec; t_ret += ret; t_wht += wht;
            t_fld += fld; t_stx += stx; t_adv += adv; t_dsc += dsc; t_bal += bal;

            return `
                <tr>
                    <td style="text-align:center;">${this.escapeHtml(row.serial_no || '')}</td>
                    <td style="text-align:center;">${this.escapeHtml(row.formatted_date || '')}</td>
                    <td class="text-left">${this.escapeHtml(row.customer_name || '')}</td>
                    <td style="text-align:right;">${this.formatNumber(inv)}</td>
                    <td style="text-align:right;">${this.formatNumber(rec)}</td>
                    <td style="text-align:right;">${this.formatNumber(ret)}</td>
                    <td style="text-align:right;">${this.formatNumber(wht)}</td>
                    <td style="text-align:right;">${this.formatNumber(fld)}</td>
                    <td style="text-align:right;">${this.formatNumber(stx)}</td>
                    <td style="text-align:right;">${this.formatNumber(adv)}</td>
                    <td style="text-align:right;">${this.formatNumber(dsc)}</td>
                    <td style="text-align:right;">${this.formatNumber(bal)}</td>
                </tr>
            `;
        }).join('');

        let dateLine = '';
        if (document.getElementById('sar_use_date').checked) {
            dateLine = `<div style="font-size:12px; margin-top:4px; font-weight:normal;">Period: ${this.escapeHtml(document.getElementById('sar_date_from').value)} To ${this.escapeHtml(document.getElementById('sar_date_to').value)}</div>`;
        }

        const printWin = window.open('', '_blank');
        printWin.document.write(`
            <html>
            <head>
                <title>Sale Activity Report - Invoice Wise</title>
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
                    th, td { border: 1px solid #cbd5e1; padding: 3px 4px; text-align: center; white-space: nowrap; }
                    th { background-color: ${themePrimary}; color: #ffffff; font-size: 9px; font-weight: bold; }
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
                        <h2>Sale Activity Report - Invoice Wise</h2>
                        ${dateLine}
                    </div>
                    <div class="hdr-right"></div>
                </div>
                <table>
                    <thead>
                        <tr>
                            <th>Invoice No.</th>
                            <th>Invoice Date</th>
                            <th class="text-left">Customer</th>
                            <th class="text-right">Invoice Amt.</th>
                            <th class="text-right">Amt. Recv</th>
                            <th class="text-right">Sale Ret.</th>
                            <th class="text-right">W.H. Tax</th>
                            <th class="text-right">Flood Tax</th>
                            <th class="text-right">Sales Tax</th>
                            <th class="text-right">Adv. Adj.</th>
                            <th class="text-right">Discount</th>
                            <th class="text-right">Balance Amt.</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${rows}
                    </tbody>
                    <tfoot>
                        <tr class="tot-row">
                            <td colspan="3" class="text-right">Totals Rs.</td>
                            <td class="text-right">${this.formatNumber(t_inv)}</td>
                            <td class="text-right">${this.formatNumber(t_rec)}</td>
                            <td class="text-right">${this.formatNumber(t_ret)}</td>
                            <td class="text-right">${this.formatNumber(t_wht)}</td>
                            <td class="text-right">${this.formatNumber(t_fld)}</td>
                            <td class="text-right">${this.formatNumber(t_stx)}</td>
                            <td class="text-right">${this.formatNumber(t_adv)}</td>
                            <td class="text-right">${this.formatNumber(t_dsc)}</td>
                            <td class="text-right">${this.formatNumber(t_bal)}</td>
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

        let csv = 'Invoice No.,Invoice Date,Customer,Invoice Amount,Amt. Received,Sale Returns,W.H. Tax,Flood Tax,Sales Tax,Adv. Adj.,Discount,Balance Amt.\n';
        let t_inv = 0, t_rec = 0, t_ret = 0, t_wht = 0, t_fld = 0, t_stx = 0, t_adv = 0, t_dsc = 0, t_bal = 0;

        this.reportData.forEach(row => {
            const inv = parseFloat(row.invoice_amount) || 0;
            const rec = parseFloat(row.amt_received) || 0;
            const ret = parseFloat(row.sale_returns) || 0;
            const wht = parseFloat(row.wh_tax) || 0;
            const fld = parseFloat(row.flood_tax) || 0;
            const stx = parseFloat(row.sales_tax) || 0;
            const adv = parseFloat(row.advance_adjusted) || 0;
            const dsc = parseFloat(row.discount) || 0;
            const bal = inv - rec - ret - wht - fld - stx - adv - dsc;

            t_inv += inv; t_rec += rec; t_ret += ret; t_wht += wht;
            t_fld += fld; t_stx += stx; t_adv += adv; t_dsc += dsc; t_bal += bal;

            const safeCust = (row.customer_name || '').replace(/"/g, '""');
            csv += `"${row.serial_no || ''}","${row.formatted_date || ''}","${safeCust}",${inv.toFixed(2)},${rec.toFixed(2)},${ret.toFixed(2)},${wht.toFixed(2)},${fld.toFixed(2)},${stx.toFixed(2)},${adv.toFixed(2)},${dsc.toFixed(2)},${bal.toFixed(2)}\n`;
        });

        csv += `,,"Totals Rs.",${t_inv.toFixed(2)},${t_rec.toFixed(2)},${t_ret.toFixed(2)},${t_wht.toFixed(2)},${t_fld.toFixed(2)},${t_stx.toFixed(2)},${t_adv.toFixed(2)},${t_dsc.toFixed(2)},${t_bal.toFixed(2)}\n`;

        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
        const link = document.createElement('a');
        const url = URL.createObjectURL(blob);
        link.setAttribute('href', url);
        link.setAttribute('download', `Sale_Activity_Invoice_Wise_${this.getLocalDateStr()}.csv`);
        link.style.visibility = 'hidden';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    }
};

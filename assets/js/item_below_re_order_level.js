window.ItemsBelowReorder = {
    allRecords: [],
    filteredRecords: [],
    lookups: { mains: [], subs: [], brands: [] },
    showAll: false,
    hideZero: false,
    selectedIndex: -1,
    isKeydownBound: false,
    _outsideClickBound: false,

    getLocalDateStr: function() {
        const d = new Date();
        return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    },

    formatVal: function(val) {
        if (val === null || val === undefined || val === '') return '-';
        const num = parseFloat(val);
        if (isNaN(num)) return '-';
        const absStr = Math.abs(num).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
        return num < 0 ? `(${absStr})` : absStr;
    },

    escapeHtml: function(str) {
        return String(str == null ? '' : str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;');
    },

    init: function() {
        const self = window.ItemsBelowReorder;
        self.selectedIndex = -1;

        const searchEl = document.getElementById('ibr_search_input');
        if (searchEl && !searchEl.dataset.bound) {
            searchEl.dataset.bound = '1';
            searchEl.addEventListener('input', () => self.applyFilterAndRender());
        }

        const tbody = document.getElementById('ibr_tbody');
        if (tbody && !tbody.dataset.bound) {
            tbody.dataset.bound = '1';
            tbody.addEventListener('click', (e) => {
                const tr = e.target.closest('tr[data-idx]');
                if (tr) self.selectRow(parseInt(tr.dataset.idx, 10));
            });
        }

        self.initCustomDropdowns();
        self.setDropdownOptions('ibr_dd_status', [
            { value: 'negative', label: 'Negative Stock Only (< 0)' },
            { value: 'zero', label: 'Zero Stock Only (= 0)' },
            { value: 'positive', label: 'Positive Stock (> 0)' }
        ], 'all', 'All Stock Status');

        self.loadLookups();
        self.loadData();
        if (!self.isKeydownBound) {
            document.addEventListener('keydown', self.handleKeydown);
            self.isKeydownBound = true;
        }
    },

    initCustomDropdowns: function() {
        const self = window.ItemsBelowReorder;
        const root = document.getElementById('ibr_root');
        if (!root) return;

        root.querySelectorAll('.ibr-dd').forEach(dd => {
            if (dd.dataset.bound) return;
            dd.dataset.bound = '1';
            const trigger = dd.querySelector('.ibr-dd-trigger');
            const search = dd.querySelector('.ibr-dd-search');
            const list = dd.querySelector('.ibr-dd-list');

            const getVisibleOpts = () => Array.from(list.querySelectorAll('.ibr-dd-opt')).filter(o => o.style.display !== 'none');

            const moveHighlight = (dir) => {
                const opts = getVisibleOpts();
                if (!opts.length) return;
                let idx = opts.findIndex(o => o.classList.contains('active'));
                if (idx === -1) idx = dir > 0 ? 0 : opts.length - 1;
                else idx = Math.max(0, Math.min(opts.length - 1, idx + dir));
                list.querySelectorAll('.ibr-dd-opt').forEach(o => o.classList.remove('active'));
                opts[idx].classList.add('active');
                opts[idx].scrollIntoView({ block: 'nearest' });
            };

            trigger.addEventListener('click', (e) => {
                e.stopPropagation();
                const wasOpen = dd.classList.contains('open');
                root.querySelectorAll('.ibr-dd.open').forEach(o => o.classList.remove('open'));
                if (!wasOpen) {
                    dd.classList.add('open');
                    if (search) {
                        search.value = '';
                        list.querySelectorAll('.ibr-dd-opt').forEach(opt => opt.style.display = '');
                        setTimeout(() => search.focus(), 10);
                    }
                }
            });

            trigger.addEventListener('keydown', (e) => {
                if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
                    e.preventDefault();
                    e.stopPropagation();
                    if (!dd.classList.contains('open')) {
                        root.querySelectorAll('.ibr-dd.open').forEach(o => o.classList.remove('open'));
                        dd.classList.add('open');
                        if (search) {
                            search.value = '';
                            list.querySelectorAll('.ibr-dd-opt').forEach(opt => opt.style.display = '');
                            setTimeout(() => search.focus(), 10);
                        }
                    } else {
                        moveHighlight(e.key === 'ArrowDown' ? 1 : -1);
                    }
                } else if (e.key === 'Escape') {
                    dd.classList.remove('open');
                }
            });

            if (search) {
                search.addEventListener('input', () => {
                    const q = search.value.trim().toLowerCase();
                    list.querySelectorAll('.ibr-dd-opt').forEach(opt => {
                        opt.style.display = opt.textContent.toLowerCase().includes(q) ? '' : 'none';
                    });
                    const vis = getVisibleOpts();
                    if (vis.length && !vis.some(o => o.classList.contains('active'))) {
                        list.querySelectorAll('.ibr-dd-opt').forEach(o => o.classList.remove('active'));
                        vis[0].classList.add('active');
                    }
                });
                search.addEventListener('keydown', (e) => {
                    if (e.key === 'ArrowDown') {
                        e.preventDefault();
                        e.stopPropagation();
                        moveHighlight(1);
                    } else if (e.key === 'ArrowUp') {
                        e.preventDefault();
                        e.stopPropagation();
                        moveHighlight(-1);
                    } else if (e.key === 'Enter') {
                        e.preventDefault();
                        e.stopPropagation();
                        const vis = getVisibleOpts();
                        const act = vis.find(o => o.classList.contains('active')) || vis[0];
                        if (act) act.click();
                        trigger.focus();
                    } else if (e.key === 'Escape') {
                        e.preventDefault();
                        dd.classList.remove('open');
                        trigger.focus();
                    }
                });
                search.addEventListener('click', (e) => e.stopPropagation());
            }

            list.addEventListener('click', (e) => {
                const opt = e.target.closest('.ibr-dd-opt');
                if (!opt) return;
                const val = opt.dataset.value || '';
                dd.dataset.value = val;
                trigger.textContent = opt.textContent;
                list.querySelectorAll('.ibr-dd-opt').forEach(o => o.classList.remove('active'));
                opt.classList.add('active');
                dd.classList.remove('open');

                if (dd.id === 'ibr_dd_cat') {
                    self.populateSubCategories(val);
                }
                self.applyFilterAndRender();
            });
        });

        if (!self._outsideClickBound) {
            self._outsideClickBound = true;
            document.addEventListener('click', (e) => {
                if (!e.target.closest('#ibr_root .ibr-dd')) {
                    document.querySelectorAll('#ibr_root .ibr-dd.open').forEach(o => o.classList.remove('open'));
                }
            });
        }
    },

    setDropdownOptions: function(ddId, options, defaultVal, defaultLabel) {
        const self = window.ItemsBelowReorder;
        const dd = document.getElementById(ddId);
        if (!dd) return;
        const list = dd.querySelector('.ibr-dd-list');
        const trigger = dd.querySelector('.ibr-dd-trigger');

        let html = `<div class="ibr-dd-opt active" data-value="${self.escapeHtml(defaultVal)}">${self.escapeHtml(defaultLabel)}</div>`;
        (options || []).forEach(o => {
            html += `<div class="ibr-dd-opt" data-value="${self.escapeHtml(o.value)}">${self.escapeHtml(o.label)}</div>`;
        });
        list.innerHTML = html;
        dd.dataset.value = defaultVal;
        trigger.textContent = defaultLabel;
    },

    loadLookups: async function() {
        const self = window.ItemsBelowReorder;
        const session = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
        const companyId = window.selectedCompanyId || session.company_id || 1;
        try {
            const res = await fetch(`api/inventory_balances.php?action=get_lookups&company_id=${companyId}`);
            if (!res.ok) return;
            const data = await res.json();
            if (data.status === 'success') {
                self.lookups.mains = data.mains || [];
                self.lookups.subs = data.subs || [];
                self.lookups.brands = data.brands || [];

                self.setDropdownOptions(
                    'ibr_dd_cat',
                    self.lookups.mains.map(m => ({ value: String(m.id), label: m.name })),
                    '',
                    'All Categories'
                );
                self.populateSubCategories('');
                self.setDropdownOptions(
                    'ibr_dd_brand',
                    self.lookups.brands.map(b => ({ value: String(b.id), label: b.name })),
                    '',
                    'All Brands'
                );
            }
        } catch (e) {
            console.error('Reorder lookups error:', e);
        }
    },

    populateSubCategories: function(mainId) {
        const self = window.ItemsBelowReorder;
        const filtered = mainId
            ? self.lookups.subs.filter(s => String(s.main_id) === String(mainId))
            : self.lookups.subs;
        self.setDropdownOptions(
            'ibr_dd_subcat',
            filtered.map(s => ({ value: String(s.id), label: s.name })),
            '',
            'All Sub Categories'
        );
    },

    toggleShowAll: function() {
        const self = window.ItemsBelowReorder;
        self.showAll = !self.showAll;
        const btn = document.getElementById('btn_ibr_show_all');
        if (btn) btn.classList.toggle('active-toggle', self.showAll);
        self.loadData();
    },

    toggleHideZero: function() {
        const self = window.ItemsBelowReorder;
        self.hideZero = !self.hideZero;
        const btn = document.getElementById('btn_ibr_hide_zero');
        if (btn) btn.classList.toggle('active-toggle', self.hideZero);
        self.loadData();
    },

    selectRow: function(index, scroll = true) {
        const self = window.ItemsBelowReorder;
        if (index < 0 || index >= self.filteredRecords.length) return;
        self.selectedIndex = index;

        const tbody = document.getElementById('ibr_tbody');
        if (!tbody) return;

        tbody.querySelectorAll('tr[data-idx]').forEach((row, idx) => {
            if (idx === index) {
                row.classList.add('selected');
                if (scroll) row.scrollIntoView({ block: 'nearest' });
            } else {
                row.classList.remove('selected');
            }
        });
    },

    handleKeydown: function(e) {
        const self = window.ItemsBelowReorder;
        const root = document.getElementById('ibr_root');
        if (!root || !root.offsetParent || self.filteredRecords.length === 0) return;
        if (['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName)) return;

        const maxIdx = self.filteredRecords.length - 1;
        let nextIdx = self.selectedIndex;

        if (e.key === 'ArrowDown' || e.keyCode === 40) {
            nextIdx = self.selectedIndex < maxIdx ? self.selectedIndex + 1 : maxIdx;
        } else if (e.key === 'ArrowUp' || e.keyCode === 38) {
            nextIdx = self.selectedIndex > 0 ? self.selectedIndex - 1 : 0;
        } else if (e.key === 'PageDown') {
            nextIdx = Math.min(maxIdx, (self.selectedIndex === -1 ? 0 : self.selectedIndex) + 12);
        } else if (e.key === 'PageUp') {
            nextIdx = Math.max(0, (self.selectedIndex === -1 ? 0 : self.selectedIndex) - 12);
        } else if (e.key === 'Home') {
            nextIdx = 0;
        } else if (e.key === 'End') {
            nextIdx = maxIdx;
        } else {
            return;
        }

        e.preventDefault();
        self.selectRow(nextIdx, true);
    },

    loadData: async function() {
        const self = window.ItemsBelowReorder;
        const tbody = document.getElementById('ibr_tbody');
        const loading = document.getElementById('ibr_loading');
        const empty = document.getElementById('ibr_empty');
        if (!tbody || !loading || !empty) return;

        const session = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
        const companyId = window.selectedCompanyId || session.company_id || 1;

        tbody.innerHTML = '';
        loading.style.display = 'block';
        empty.style.display = 'none';

        try {
            let url = `api/items_below_reorder.php?action=get_report&company_id=${encodeURIComponent(companyId)}`;
            if (self.showAll) url += `&show_all=1`;
            if (self.hideZero) url += `&hide_zero_reorder=1`;

            const response = await fetch(url);
            const result = await response.json();
            loading.style.display = 'none';

            if (result.status === 'success') {
                self.allRecords = Array.isArray(result.records) ? result.records : [];
                self.applyFilterAndRender();
            } else {
                throw new Error(result.error || 'Failed to fetch data');
            }
        } catch (error) {
            loading.style.display = 'none';
            empty.style.display = 'block';
            empty.textContent = error.message;
            console.error('Items Below Reorder Error:', error);
        }
    },

    applyFilterAndRender: function() {
        const self = window.ItemsBelowReorder;
        const tbody = document.getElementById('ibr_tbody');
        const empty = document.getElementById('ibr_empty');
        if (!tbody || !empty) return;

        const q = (document.getElementById('ibr_search_input')?.value || '').trim().toLowerCase();
        const catId = document.getElementById('ibr_dd_cat')?.dataset.value || '';
        const subCatId = document.getElementById('ibr_dd_subcat')?.dataset.value || '';
        const brandId = document.getElementById('ibr_dd_brand')?.dataset.value || '';
        const statusVal = document.getElementById('ibr_dd_status')?.dataset.value || 'all';

        self.filteredRecords = self.allRecords.filter(r => {
            if (q && !(
                String(r.item_code || '').toLowerCase().includes(q) ||
                String(r.item_name || '').toLowerCase().includes(q)
            )) return false;
            if (catId && String(r.main_category_id) !== String(catId)) return false;
            if (subCatId && String(r.sub_category_id) !== String(subCatId)) return false;
            if (brandId && String(r.brand_id) !== String(brandId)) return false;

            const bal = parseFloat(r.balance_in_hand) || 0;
            if (statusVal === 'negative' && !(bal < 0)) return false;
            if (statusVal === 'zero' && bal !== 0) return false;
            if (statusVal === 'positive' && !(bal > 0)) return false;

            return true;
        });

        self.selectedIndex = -1;

        if (self.filteredRecords.length === 0) {
            tbody.innerHTML = '';
            empty.style.display = 'block';
            return;
        }

        empty.style.display = 'none';
        const rowsHtml = self.filteredRecords.map((row, index) => {
            const ctnNeg = row.bal_ctn_bags !== null && parseFloat(row.bal_ctn_bags) < 0 ? 'color:#dc2626;' : '';
            const pcsNeg = row.bal_pcs !== null && parseFloat(row.bal_pcs) < 0 ? 'color:#dc2626;' : '';
            const kgNeg = row.bal_kg !== null && parseFloat(row.bal_kg) < 0 ? 'color:#dc2626;' : '';

            return `<tr data-idx="${index}">
                <td style="text-align: center;"><span class="ibr-row-pointer"></span></td>
                <td>${self.escapeHtml(row.item_code)}</td>
                <td title="${self.escapeHtml(row.item_name)}">${self.escapeHtml(row.item_name)}</td>
                <td style="text-align: center;">${self.escapeHtml(row.unit)}</td>
                <td style="text-align: right;">${self.formatVal(row.re_order_qty)}</td>
                <td style="text-align: right; font-weight:600; ${ctnNeg}">${self.formatVal(row.bal_ctn_bags)}</td>
                <td style="text-align: right; font-weight:600; ${pcsNeg}">${self.formatVal(row.bal_pcs)}</td>
                <td style="text-align: right; font-weight:600; ${kgNeg}">${self.formatVal(row.bal_kg)}</td>
            </tr>`;
        });
        tbody.innerHTML = rowsHtml.join('');

        if (self.filteredRecords.length > 0) {
            self.selectRow(0, false);
        }
    },

    exportExcel: function() {
        const self = window.ItemsBelowReorder;
        if (!self.filteredRecords || self.filteredRecords.length === 0) {
            alert('No data to export.');
            return;
        }

        const headers = ['Item Code', 'Item Name', 'Unit', 'Re-Order Qty', 'Ctn / Bags', 'Pcs', 'Kg'];
        const csvEsc = (v) => `"${String(v == null ? '' : v).replace(/"/g, '""')}"`;

        const lines = [headers.map(csvEsc).join(',')];
        self.filteredRecords.forEach(r => {
            lines.push([
                r.item_code || '',
                r.item_name || '',
                r.unit || '',
                (parseFloat(r.re_order_qty) || 0).toFixed(2),
                r.bal_ctn_bags !== null && r.bal_ctn_bags !== undefined ? (parseFloat(r.bal_ctn_bags) || 0).toFixed(2) : '-',
                r.bal_pcs !== null && r.bal_pcs !== undefined ? (parseFloat(r.bal_pcs) || 0).toFixed(2) : '-',
                r.bal_kg !== null && r.bal_kg !== undefined ? (parseFloat(r.bal_kg) || 0).toFixed(2) : '-'
            ].map(csvEsc).join(','));
        });

        const blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `Items_Below_Reorder_${self.getLocalDateStr()}.csv`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    },

    printReport: async function() {
        const self = window.ItemsBelowReorder;
        if (!self.filteredRecords || self.filteredRecords.length === 0) {
            alert('No data to print.');
            return;
        }

        const session = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
        const companyId = session.company_id || 1;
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
        } catch (e) {}

        const companyName = companyInfo.name || session.company_name || 'SOFTIFYX TECHNOLOGIES';
        const actualLogo = (typeof window.getCompanyLogo === 'function')
            ? window.getCompanyLogo()
            : ((typeof logoData !== 'undefined' && logoData) ? logoData : 'assets/logos/logo.png');
        const baseUrl = window.location.origin + window.location.pathname.replace(/[^/]*$/, '');

        const rowsHtml = self.filteredRecords.map(r => `
            <tr>
                <td>${self.escapeHtml(r.item_code)}</td>
                <td>${self.escapeHtml(r.item_name)}</td>
                <td style="text-align:center;">${self.escapeHtml(r.unit)}</td>
                <td style="text-align:right;">${self.formatVal(r.re_order_qty)}</td>
                <td style="text-align:right;">${self.formatVal(r.bal_ctn_bags)}</td>
                <td style="text-align:right;">${self.formatVal(r.bal_pcs)}</td>
                <td style="text-align:right;">${self.formatVal(r.bal_kg)}</td>
            </tr>
        `).join('');

        const filterParts = [];
        const catLbl = document.querySelector('#ibr_dd_cat .ibr-dd-trigger')?.textContent;
        const subLbl = document.querySelector('#ibr_dd_subcat .ibr-dd-trigger')?.textContent;
        const brandLbl = document.querySelector('#ibr_dd_brand .ibr-dd-trigger')?.textContent;
        const statusLbl = document.querySelector('#ibr_dd_status .ibr-dd-trigger')?.textContent;
        if (document.getElementById('ibr_dd_cat')?.dataset.value) filterParts.push(`Category: ${catLbl}`);
        if (document.getElementById('ibr_dd_subcat')?.dataset.value) filterParts.push(`Sub Category: ${subLbl}`);
        if (document.getElementById('ibr_dd_brand')?.dataset.value) filterParts.push(`Brand: ${brandLbl}`);
        if (document.getElementById('ibr_dd_status')?.dataset.value !== 'all') filterParts.push(`Status: ${statusLbl}`);
        const filtersHtml = filterParts.join(' | ');

        const printContent = `<!DOCTYPE html>
        <html>
        <head>
            <title>Item Below Re-Order Level</title>
            <base href="${baseUrl}">
            <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/5.15.4/css/all.min.css">
            <style>
                @page { margin: 0; size: A4 portrait; }
                body { font-family: 'Segoe UI', Arial, sans-serif; font-size: 9px; color: #000; margin: 8mm; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
                .header-area { display: flex; justify-content: space-between; border-bottom: 2px solid ${themeColor}; padding-bottom: 8px; margin-bottom: 10px; }
                .logo-box { width: 70px; height: 70px; display: flex; align-items: center; justify-content: center; }
                .logo-box img { max-width: 100%; max-height: 100%; object-fit: contain; }
                .company-info { flex: 1; padding-left: 14px; display: flex; flex-direction: column; justify-content: center; }
                .company-name { color: ${themeColor}; font-size: 17px; font-weight: bold; margin: 0 0 5px 0; text-transform: uppercase; }
                .company-contacts { font-size: 9px; line-height: 1.5; }
                .company-contacts i { color: ${themeColor}; width: 12px; text-align: center; margin-right: 3px; }
                .invoice-badge-area { text-align: right; min-width: 170px; display: flex; flex-direction: column; align-items: flex-end; justify-content: center; }
                .invoice-title { color: ${themeColor}; font-size: 12px; font-weight: bold; text-transform: uppercase; }
                table { width: 100%; border-collapse: collapse; font-size: 9px; }
                th, td { border: 1px solid #cbd5e1; padding: 3px 4px; }
                th { background: ${themeColor}; color: #fff; font-weight: bold; text-transform: uppercase; }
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
                    <div class="invoice-title">Item Below Re-Order Level</div>
                </div>
            </div>
            ${filtersHtml ? `<div style="margin-bottom:8px; font-weight:bold; font-size:10px; color:#334155;">${self.escapeHtml(filtersHtml)}</div>` : ''}
            <table>
                <thead>
                    <tr>
                        <th rowspan="2" style="text-align:left;">Item Code</th>
                        <th rowspan="2" style="text-align:left;">Item Name</th>
                        <th rowspan="2" style="text-align:center;">Unit</th>
                        <th rowspan="2" style="text-align:right;">Re-Order Qty</th>
                        <th colspan="3" style="text-align:center;">Balance in Hand</th>
                    </tr>
                    <tr>
                        <th style="text-align:right;">Ctn / Bags</th>
                        <th style="text-align:right;">Pcs</th>
                        <th style="text-align:right;">Kg</th>
                    </tr>
                </thead>
                <tbody>${rowsHtml}</tbody>
            </table>
            <div style="display:flex; justify-content:space-between; color:#64748b; font-size:9px; margin-top:12px; font-style:italic;">
                <span>Printed by: ${self.escapeHtml(session.name || session.username || 'User')}</span>
                <span>Generated: ${new Date().toLocaleString()} | SoftifyX ERP</span>
            </div>
            <script>window.onload = function() { window.print(); window.close(); }</script>
        </body>
        </html>`;

        const win = window.open('', '_blank');
        win.document.write(printContent);
        win.document.close();
        win.focus();
    }
};

window.MaterialConsumptionReportModule = {
    reportData: [],
    selectedIndex: -1,
    allSubs: [],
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
        const self = window.MaterialConsumptionReportModule;
        self.reportData = [];
        self.selectedIndex = -1;

        const today = self.getLocalDateStr();
        document.getElementById('mcr_date_from').value = today;
        document.getElementById('mcr_date_to').value = today;

        self.initCustomDropdowns();
        self.setupFilters();
        self.bindEvents();
        await self.loadLookups();
    },

    setupFilters: function() {
        const self = window.MaterialConsumptionReportModule;

        const allItemsRad = document.getElementById('mcr_all_items');
        const selCatRad = document.getElementById('mcr_select_cat');
        const toggleCatMode = () => {
            const disabled = allItemsRad.checked;
            document.getElementById('mcr_category').disabled = disabled;
            self.setDropdownDisabled('mcr_dd_cat', disabled);
            if (disabled) {
                document.getElementById('mcr_category').value = '';
                self.syncCustomDropdown('mcr_category', 'mcr_dd_cat');
            }
        };
        allItemsRad.addEventListener('change', toggleCatMode);
        selCatRad.addEventListener('change', toggleCatMode);

        document.getElementById('mcr_use_subcat').addEventListener('change', function() {
            const sel = document.getElementById('mcr_sub_category');
            sel.disabled = !this.checked;
            self.setDropdownDisabled('mcr_dd_subcat', !this.checked);
            if (!this.checked) {
                sel.value = '';
                self.syncCustomDropdown('mcr_sub_category', 'mcr_dd_subcat');
            }
        });

        document.getElementById('mcr_use_location').addEventListener('change', function() {
            const sel = document.getElementById('mcr_location');
            sel.disabled = !this.checked;
            self.setDropdownDisabled('mcr_dd_loc', !this.checked);
            if (!this.checked) {
                sel.value = '';
                self.syncCustomDropdown('mcr_location', 'mcr_dd_loc');
            }
        });

        document.getElementById('mcr_use_date').addEventListener('change', function() {
            document.getElementById('mcr_date_from').disabled = !this.checked;
            document.getElementById('mcr_date_to').disabled = !this.checked;
        });
    },

    bindEvents: function() {
        const self = window.MaterialConsumptionReportModule;
        document.getElementById('mcr_btn_display').onclick = self.fetchReport;
        document.getElementById('mcr_btn_print').onclick = self.printReport;
        document.getElementById('mcr_btn_excel').onclick = self.exportExcel;

        const tbody = document.getElementById('mcr_tbody');
        if (tbody && !tbody.dataset.bound) {
            tbody.dataset.bound = '1';
            tbody.addEventListener('click', (e) => {
                const tr = e.target.closest('tr[data-idx]');
                if (tr) self.selectRow(parseInt(tr.dataset.idx, 10));
            });
        }

        if (!self.isKeydownBound) {
            self.isKeydownBound = true;
            document.addEventListener('keydown', self.handleKeyDown);
        }
    },

    initCustomDropdowns: function() {
        const self = window.MaterialConsumptionReportModule;
        const root = document.getElementById('mcr_root');
        if (!root) return;

        root.querySelectorAll('.mcr-dd').forEach(dd => {
            if (dd.dataset.bound) return;
            dd.dataset.bound = '1';
            const trigger = dd.querySelector('.mcr-dd-trigger');
            const search = dd.querySelector('.mcr-dd-search');
            const list = dd.querySelector('.mcr-dd-list');
            const selectId = dd.dataset.for;

            const getVisibleOpts = () => Array.from(list.querySelectorAll('.mcr-dd-opt')).filter(o => o.style.display !== 'none');
            const moveHighlight = (dir) => {
                const opts = getVisibleOpts();
                if (!opts.length) return;
                let idx = opts.findIndex(o => o.classList.contains('active'));
                if (idx === -1) idx = dir > 0 ? 0 : opts.length - 1;
                else idx = Math.max(0, Math.min(opts.length - 1, idx + dir));
                list.querySelectorAll('.mcr-dd-opt').forEach(o => o.classList.remove('active'));
                opts[idx].classList.add('active');
                opts[idx].scrollIntoView({ block: 'nearest' });
            };

            trigger.addEventListener('click', (e) => {
                e.stopPropagation();
                if (dd.classList.contains('disabled')) return;
                const wasOpen = dd.classList.contains('open');
                root.querySelectorAll('.mcr-dd.open').forEach(o => o.classList.remove('open'));
                if (!wasOpen) {
                    dd.classList.add('open');
                    if (search) {
                        search.value = '';
                        list.querySelectorAll('.mcr-dd-opt').forEach(opt => opt.style.display = '');
                        setTimeout(() => search.focus(), 10);
                    }
                }
            });

            trigger.addEventListener('keydown', (e) => {
                if (dd.classList.contains('disabled')) return;
                if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
                    e.preventDefault();
                    e.stopPropagation();
                    if (!dd.classList.contains('open')) {
                        root.querySelectorAll('.mcr-dd.open').forEach(o => o.classList.remove('open'));
                        dd.classList.add('open');
                        if (search) {
                            search.value = '';
                            list.querySelectorAll('.mcr-dd-opt').forEach(opt => opt.style.display = '');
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
                    list.querySelectorAll('.mcr-dd-opt').forEach(opt => {
                        opt.style.display = opt.textContent.toLowerCase().includes(q) ? '' : 'none';
                    });
                    const vis = getVisibleOpts();
                    if (vis.length && !vis.some(o => o.classList.contains('active'))) {
                        list.querySelectorAll('.mcr-dd-opt').forEach(o => o.classList.remove('active'));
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
                const opt = e.target.closest('.mcr-dd-opt');
                if (!opt) return;
                const val = opt.dataset.value || '';
                dd.dataset.value = val;
                trigger.textContent = opt.textContent;
                list.querySelectorAll('.mcr-dd-opt').forEach(o => o.classList.remove('active'));
                opt.classList.add('active');
                dd.classList.remove('open');

                const sel = document.getElementById(selectId);
                if (sel) {
                    sel.value = val;
                    sel.dispatchEvent(new Event('change'));
                }
            });
        });

        if (!self._outsideClickBound) {
            self._outsideClickBound = true;
            document.addEventListener('click', (e) => {
                if (!e.target.closest('#mcr_root .mcr-dd')) {
                    document.querySelectorAll('#mcr_root .mcr-dd.open').forEach(o => o.classList.remove('open'));
                }
            });
        }
    },

    setDropdownDisabled: function(ddId, isDisabled) {
        const dd = document.getElementById(ddId);
        if (!dd) return;
        const trigger = dd.querySelector('.mcr-dd-trigger');
        dd.classList.toggle('disabled', isDisabled);
        if (trigger) trigger.disabled = isDisabled;
        if (isDisabled) dd.classList.remove('open');
    },

    syncCustomDropdown: function(selectId, ddId) {
        const sel = document.getElementById(selectId);
        const dd = document.getElementById(ddId);
        if (!sel || !dd) return;
        const list = dd.querySelector('.mcr-dd-list');
        const trigger = dd.querySelector('.mcr-dd-trigger');
        const curVal = sel.value;

        list.innerHTML = Array.from(sel.options).map(opt => {
            const isAct = opt.value === curVal;
            return `<div class="mcr-dd-opt${isAct ? ' active' : ''}" data-value="${this.escapeHtml(opt.value)}">${this.escapeHtml(opt.text)}</div>`;
        }).join('');

        const activeOpt = sel.options[sel.selectedIndex] || sel.options[0];
        if (activeOpt) {
            dd.dataset.value = activeOpt.value;
            trigger.textContent = activeOpt.text;
        }
    },

    loadLookups: async function() {
        const self = window.MaterialConsumptionReportModule;
        const session = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
        const companyId = window.selectedCompanyId || session.company_id || 1;

        try {
            const [tree, locs] = await Promise.all([
                fetch(`api/inventory.php?action=get_inventory_tree&company_id=${companyId}`).then(r => r.json()).catch(() => null),
                fetch(`api/inventory.php?action=get_locations&company_id=${companyId}`).then(r => r.json()).catch(() => [])
            ]);

            if (tree && !tree.error) {
                const catSel = document.getElementById('mcr_category');
                catSel.innerHTML = '<option value="">Select Category...</option>';
                if (Array.isArray(tree.mains)) {
                    tree.mains.forEach(c => {
                        catSel.innerHTML += `<option value="${c.id}">${self.escapeHtml(c.code)} - ${self.escapeHtml(c.name)}</option>`;
                    });
                }
                self.syncCustomDropdown('mcr_category', 'mcr_dd_cat');

                self.allSubs = Array.isArray(tree.subs) ? tree.subs : [];
                const renderSubs = (mainId) => {
                    const subSel = document.getElementById('mcr_sub_category');
                    subSel.innerHTML = '<option value="">Select Sub Category...</option>';
                    self.allSubs.forEach(s => {
                        if (!mainId || String(s.main_id) === String(mainId)) {
                            subSel.innerHTML += `<option value="${s.id}">${self.escapeHtml(s.code)} - ${self.escapeHtml(s.name)}</option>`;
                        }
                    });
                    self.syncCustomDropdown('mcr_sub_category', 'mcr_dd_subcat');
                };

                renderSubs();
                catSel.addEventListener('change', (e) => {
                    renderSubs(e.target.value);
                    document.getElementById('mcr_sub_category').value = '';
                    self.syncCustomDropdown('mcr_sub_category', 'mcr_dd_subcat');
                });
            }

            if (Array.isArray(locs)) {
                const locSel = document.getElementById('mcr_location');
                locSel.innerHTML = '<option value="">Select Location...</option>';
                locs.forEach(l => {
                    locSel.innerHTML += `<option value="${l.id}">${self.escapeHtml(l.name)}</option>`;
                });
                self.syncCustomDropdown('mcr_location', 'mcr_dd_loc');
            }
        } catch (e) {
            console.error('Error loading lookups:', e);
        }
    },

    fetchReport: async function() {
        const self = window.MaterialConsumptionReportModule;
        const session = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
        const companyId = window.selectedCompanyId || session.company_id || 1;

        let url = `api/material_consumption_report.php?action=get_data&company_id=${encodeURIComponent(companyId)}`;

        if (document.getElementById('mcr_select_cat').checked) {
            const catId = document.getElementById('mcr_category').value;
            if (!catId) { alert('Please select a valid Category.'); return; }
            url += `&category_id=${encodeURIComponent(catId)}`;
        }
        if (document.getElementById('mcr_use_subcat').checked) {
            const subId = document.getElementById('mcr_sub_category').value;
            if (!subId) { alert('Please select a valid Sub Category.'); return; }
            url += `&sub_category_id=${encodeURIComponent(subId)}`;
        }
        if (document.getElementById('mcr_use_location').checked) {
            const locId = document.getElementById('mcr_location').value;
            if (!locId) { alert('Please select a valid Location.'); return; }
            url += `&location_id=${encodeURIComponent(locId)}`;
        }
        if (document.getElementById('mcr_use_date').checked) {
            const fd = document.getElementById('mcr_date_from').value;
            const td = document.getElementById('mcr_date_to').value;
            if (!fd || !td) { alert('Please enter valid dates.'); return; }
            url += `&from_date=${encodeURIComponent(fd)}&to_date=${encodeURIComponent(td)}`;
        }

        try {
            const res = await fetch(url);
            if (!res.ok) throw new Error('HTTP ' + res.status);
            const data = await res.json();
            if (data.error) throw new Error(data.error);

            self.reportData = Array.isArray(data) ? data : [];
            self.selectedIndex = -1;
            self.renderGrid();
        } catch (e) {
            console.error(e);
            alert('Error loading report: ' + e.message);
        }
    },

    renderGrid: function() {
        const self = window.MaterialConsumptionReportModule;
        const tbody = document.getElementById('mcr_tbody');

        let totBags = 0, totQty = 0, totAmt = 0;

        if (self.reportData.length === 0) {
            tbody.innerHTML = '<tr><td colspan="9" style="text-align:center; padding:18px; color:#64748b;">No records found</td></tr>';
        } else {
            const rowsHtml = self.reportData.map((r, idx) => {
                if (r.total_bags !== null && r.total_bags !== undefined) totBags += parseFloat(r.total_bags) || 0;
                totQty += parseFloat(r.total_qty) || 0;
                totAmt += parseFloat(r.total_amount) || 0;

                return `<tr data-idx="${idx}">
                    <td style="text-align:center;"><span class="mcr-row-pointer"></span></td>
                    <td>${self.escapeHtml(r.item_code)}</td>
                    <td>${self.escapeHtml(r.hs_code)}</td>
                    <td title="${self.escapeHtml(r.item_name)}">${self.escapeHtml(r.item_name)}</td>
                    <td style="text-align:right; font-weight:600;">${self.formatVal(r.total_bags)}</td>
                    <td style="text-align:right;">${self.formatVal(r.total_qty)}</td>
                    <td style="text-align:center;">${self.escapeHtml(r.unit)}</td>
                    <td style="text-align:right;">${self.formatVal(r.avg_rate)}</td>
                    <td style="text-align:right; font-weight:600;">${self.formatVal(r.total_amount)}</td>
                </tr>`;
            });
            tbody.innerHTML = rowsHtml.join('');
            self.selectRow(0, false);
        }

        document.getElementById('mcr_tot_bags').textContent = self.formatVal(totBags);
        document.getElementById('mcr_tot_qty').textContent = self.formatVal(totQty);
        document.getElementById('mcr_tot_amt').textContent = self.formatVal(totAmt);
    },

    selectRow: function(index, scroll = true) {
        const self = window.MaterialConsumptionReportModule;
        if (index < 0 || index >= self.reportData.length) return;
        self.selectedIndex = index;

        const tbody = document.getElementById('mcr_tbody');
        if (!tbody) return;
        tbody.querySelectorAll('tr[data-idx]').forEach((r, idx) => {
            if (idx === index) {
                r.classList.add('selected');
                if (scroll) r.scrollIntoView({ block: 'nearest' });
            } else {
                r.classList.remove('selected');
            }
        });
    },

    handleKeyDown: function(e) {
        const self = window.MaterialConsumptionReportModule;
        const root = document.getElementById('mcr_root');
        if (!root || !root.offsetParent || self.reportData.length === 0) return;
        if (['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName)) return;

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
        } else {
            return;
        }

        e.preventDefault();
        self.selectRow(nextIdx, true);
    },

    exportExcel: function() {
        const self = window.MaterialConsumptionReportModule;
        if (!self.reportData || self.reportData.length === 0) {
            alert('No data to export.');
            return;
        }

        const headers = ['Item Code', 'HS Code', 'Item Name', 'Bags', 'Quantity', 'Unit', 'Average Rate', 'Amount'];
        const csvEsc = (v) => `"${String(v == null ? '' : v).replace(/"/g, '""')}"`;

        const lines = [headers.map(csvEsc).join(',')];
        self.reportData.forEach(r => {
            lines.push([
                r.item_code || '',
                r.hs_code || '',
                r.item_name || '',
                r.total_bags !== null && r.total_bags !== undefined ? (parseFloat(r.total_bags) || 0).toFixed(2) : '-',
                (parseFloat(r.total_qty) || 0).toFixed(2),
                r.unit || '',
                (parseFloat(r.avg_rate) || 0).toFixed(2),
                (parseFloat(r.total_amount) || 0).toFixed(2)
            ].map(csvEsc).join(','));
        });

        lines.push([
            '', '', 'Totals',
            document.getElementById('mcr_tot_bags').textContent.replace(/,/g, ''),
            document.getElementById('mcr_tot_qty').textContent.replace(/,/g, ''),
            '', '',
            document.getElementById('mcr_tot_amt').textContent.replace(/,/g, '')
        ].map(csvEsc).join(','));

        const blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `Material_Consumption_Report_${self.getLocalDateStr()}.csv`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    },

    printReport: async function() {
        const self = window.MaterialConsumptionReportModule;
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
        } catch (e) {}

        const companyName = companyInfo.name || session.company_name || 'SOFTIFYX TECHNOLOGIES';
        const actualLogo = (typeof window.getCompanyLogo === 'function')
            ? window.getCompanyLogo()
            : ((typeof logoData !== 'undefined' && logoData) ? logoData : 'assets/logos/logo.png');
        const baseUrl = window.location.origin + window.location.pathname.replace(/[^/]*$/, '');

        const filterParts = [];
        if (document.getElementById('mcr_select_cat').checked) {
            filterParts.push(`Category: ${document.querySelector('#mcr_dd_cat .mcr-dd-trigger')?.textContent || ''}`);
        }
        if (document.getElementById('mcr_use_subcat').checked) {
            filterParts.push(`Sub Category: ${document.querySelector('#mcr_dd_subcat .mcr-dd-trigger')?.textContent || ''}`);
        }
        if (document.getElementById('mcr_use_location').checked) {
            filterParts.push(`Location: ${document.querySelector('#mcr_dd_loc .mcr-dd-trigger')?.textContent || ''}`);
        }
        if (document.getElementById('mcr_use_date').checked) {
            filterParts.push(`Period: ${document.getElementById('mcr_date_from').value} to ${document.getElementById('mcr_date_to').value}`);
        }
        const filtersHtml = filterParts.join(' | ');

        const rowsHtml = self.reportData.map(r => `
            <tr>
                <td>${self.escapeHtml(r.item_code)}</td>
                <td>${self.escapeHtml(r.hs_code)}</td>
                <td>${self.escapeHtml(r.item_name)}</td>
                <td style="text-align:right;">${self.formatVal(r.total_bags)}</td>
                <td style="text-align:right;">${self.formatVal(r.total_qty)}</td>
                <td style="text-align:center;">${self.escapeHtml(r.unit)}</td>
                <td style="text-align:right;">${self.formatVal(r.avg_rate)}</td>
                <td style="text-align:right; font-weight:bold;">${self.formatVal(r.total_amount)}</td>
            </tr>
        `).join('');

        const printContent = `<!DOCTYPE html>
        <html>
        <head>
            <title>Material Consumption Report</title>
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
                    <div class="invoice-title">Material Consumption Report</div>
                </div>
            </div>
            ${filtersHtml ? `<div style="margin-bottom:8px; font-weight:bold; font-size:10px; color:#334155;">${self.escapeHtml(filtersHtml)}</div>` : ''}
            <table>
                <thead>
                    <tr>
                        <th style="text-align:left;">Item Code</th>
                        <th style="text-align:left;">HS Code</th>
                        <th style="text-align:left;">Item Name</th>
                        <th style="text-align:right;">Bags</th>
                        <th style="text-align:right;">Quantity</th>
                        <th style="text-align:center;">Unit</th>
                        <th style="text-align:right;">Avg. Rate</th>
                        <th style="text-align:right;">Amount</th>
                    </tr>
                </thead>
                <tbody>
                    ${rowsHtml}
                    <tr class="tot-row">
                        <td colspan="3" style="text-align:right; font-style:italic;">Totals</td>
                        <td style="text-align:right;">${document.getElementById('mcr_tot_bags').textContent}</td>
                        <td style="text-align:right;">${document.getElementById('mcr_tot_qty').textContent}</td>
                        <td colspan="2"></td>
                        <td style="text-align:right;">${document.getElementById('mcr_tot_amt').textContent}</td>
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

        const win = window.open('', '_blank');
        win.document.write(printContent);
        win.document.close();
        win.focus();
    }
};

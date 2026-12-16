window.VendorBalancesModule = {
    _ver: 'v2-modern',
    currentData: [],
    allGroupsExpanded: false,
    _ddRebuild: null,

    getEl: function(id) {
        return document.getElementById(id);
    },

    escapeHtml: function(str) {
        if (str === null || str === undefined) return '';
        return String(str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    },

    init: async function() {
        const self = window.VendorBalancesModule;
        const session = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
        const companyId = session.company_id || 1;

        const fromD = self.getEl('vub_from_date');
        const toD = self.getEl('vub_to_date');
        if (fromD) fromD.value = '';
        if (toD) toD.value = '';

        self.enhanceSelect();

        // Load Vendor Types
        const loadOptions = async (url, elId, valField, textField) => {
            try {
                const r = await fetch(url);
                if (r.ok) {
                    const d = await r.json();
                    const sel = self.getEl(elId);
                    if (sel) {
                        sel.innerHTML = '<option value="">--Select--</option>';
                        if (Array.isArray(d)) {
                            d.forEach(item => {
                                const opt = document.createElement('option');
                                opt.value = item[valField];
                                opt.textContent = item[textField];
                                sel.appendChild(opt);
                            });
                        }
                        if (typeof self._ddRebuild === 'function') self._ddRebuild(false);
                    }
                }
            } catch (e) {
                console.error('Error loading options for ' + elId, e);
            }
        };

        await loadOptions(`api/maintain.php?action=get_vendor_types&company_id=${companyId}`, 'vub_sel_vendor_type', 'id', 'name');

        // Checkbox logic for enabling/disabling select + custom dropdown sync
        const chk = self.getEl('vub_chk_vendor_type');
        const sel = self.getEl('vub_sel_vendor_type');
        if (chk && sel && !chk.dataset.bound) {
            chk.dataset.bound = '1';
            chk.addEventListener('change', () => {
                sel.disabled = !chk.checked;
                if (!chk.checked) sel.value = '';
                if (typeof self._ddRebuild === 'function') self._ddRebuild(true);
            });
        }

        const btnDisplay = self.getEl('vub_btn_display');
        if (btnDisplay) btnDisplay.onclick = self.fetchBalances;

        const btnPrint = self.getEl('vub_btn_print');
        if (btnPrint) btnPrint.onclick = self.printReport;

        const btnExcel = self.getEl('vub_btn_excel');
        if (btnExcel) btnExcel.onclick = self.exportToExcel;

        const chkZero = self.getEl('vub_chk_zero_balance');
        if (chkZero && !chkZero.dataset.bound) {
            chkZero.dataset.bound = '1';
            chkZero.addEventListener('change', self.fetchBalances);
        }
    },

    enhanceSelect: function() {
        const self = this;
        const root = self.getEl('vub_root');
        const selectEl = self.getEl('vub_sel_vendor_type');
        if (!root || !selectEl || selectEl.dataset.vubEnhanced === '1') return;
        selectEl.dataset.vubEnhanced = '1';

        if (!document.body.dataset.vubDdDocBound) {
            document.body.dataset.vubDdDocBound = '1';
            document.addEventListener('click', (e) => {
                if (!e.target.closest('.vub-dd')) {
                    document.querySelectorAll('#vub_root .vub-dd.open').forEach(dd => dd.classList.remove('open'));
                }
            });
        }

        const dd = document.createElement('div');
        dd.className = 'vub-dd' + (selectEl.disabled ? ' disabled' : '');

        const trigger = document.createElement('div');
        trigger.className = 'vub-dd-trigger';
        trigger.tabIndex = selectEl.disabled ? -1 : 0;

        const textSpan = document.createElement('span');
        textSpan.className = 'vub-dd-text';
        textSpan.textContent = '--Select--';

        const arrow = document.createElement('i');
        arrow.className = 'fas fa-chevron-down vub-dd-arrow';

        trigger.appendChild(textSpan);
        trigger.appendChild(arrow);

        const menu = document.createElement('div');
        menu.className = 'vub-dd-menu';

        const searchWrap = document.createElement('div');
        searchWrap.className = 'vub-dd-search-wrap';
        const searchInput = document.createElement('input');
        searchInput.type = 'text';
        searchInput.className = 'vub-dd-search';
        searchInput.placeholder = 'Search...';
        searchWrap.appendChild(searchInput);

        const list = document.createElement('div');
        list.className = 'vub-dd-list';

        menu.appendChild(searchWrap);
        menu.appendChild(list);
        dd.appendChild(trigger);
        dd.appendChild(menu);

        selectEl.style.display = 'none';
        selectEl.parentNode.insertBefore(dd, selectEl.nextSibling);

        const renderList = (query = '') => {
            const q = query.trim().toLowerCase();
            list.innerHTML = '';
            Array.from(selectEl.options).forEach(opt => {
                if (q && opt.value !== '' && !opt.textContent.toLowerCase().includes(q)) return;
                const item = document.createElement('div');
                item.className = 'vub-dd-option' + (opt.value === selectEl.value ? ' selected' : '');
                item.dataset.value = opt.value;
                item.textContent = opt.textContent;
                item.addEventListener('click', (e) => {
                    e.stopPropagation();
                    selectEl.value = opt.value;
                    dd.classList.remove('open');
                    syncUI(true);
                    selectEl.dispatchEvent(new Event('change', { bubbles: true }));
                });
                list.appendChild(item);
            });
        };

        const syncUI = (syncOnly) => {
            dd.classList.toggle('disabled', !!selectEl.disabled);
            trigger.tabIndex = selectEl.disabled ? -1 : 0;
            if (selectEl.disabled) dd.classList.remove('open');

            const selectedOpt = selectEl.options[selectEl.selectedIndex];
            textSpan.textContent = selectedOpt ? selectedOpt.textContent : '--Select--';

            if (!syncOnly) {
                renderList(searchInput.value);
            } else {
                list.querySelectorAll('.vub-dd-option').forEach(o => {
                    o.classList.toggle('selected', o.dataset.value === selectEl.value);
                });
            }
        };

        self._ddRebuild = syncUI;
        selectEl.addEventListener('change', () => syncUI(true));

        searchInput.addEventListener('click', e => e.stopPropagation());
        searchInput.addEventListener('input', () => renderList(searchInput.value));
        searchInput.addEventListener('keydown', (e) => {
            const opts = Array.from(list.querySelectorAll('.vub-dd-option'));
            if (e.key === 'Escape') {
                dd.classList.remove('open');
                trigger.focus();
                return;
            }
            if (!opts.length) return;
            let idx = opts.findIndex(o => o.classList.contains('highlighted'));
            if (idx < 0) idx = opts.findIndex(o => o.classList.contains('selected'));
            if (e.key === 'ArrowDown') {
                e.preventDefault();
                idx = (idx + 1) % opts.length;
                opts.forEach(o => o.classList.remove('highlighted'));
                opts[idx].classList.add('highlighted');
                opts[idx].scrollIntoView({ block: 'nearest' });
            } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                idx = idx <= 0 ? opts.length - 1 : idx - 1;
                opts.forEach(o => o.classList.remove('highlighted'));
                opts[idx].classList.add('highlighted');
                opts[idx].scrollIntoView({ block: 'nearest' });
            } else if (e.key === 'Enter') {
                e.preventDefault();
                const target = opts[idx >= 0 ? idx : 0];
                if (target) target.click();
            }
        });

        trigger.addEventListener('click', (e) => {
            e.stopPropagation();
            if (selectEl.disabled) return;
            const wasOpen = dd.classList.contains('open');
            dd.classList.remove('open');
            if (!wasOpen) {
                searchInput.value = '';
                renderList('');
                dd.classList.add('open');
                setTimeout(() => searchInput.focus(), 10);
            }
        });

        trigger.addEventListener('keydown', (e) => {
            if (selectEl.disabled) return;
            if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowDown') {
                e.preventDefault();
                if (!dd.classList.contains('open')) trigger.click();
            } else if (e.key === 'Escape') {
                dd.classList.remove('open');
            }
        });

        syncUI(false);
    },

    fetchBalances: async function() {
        const self = window.VendorBalancesModule;
        const session = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
        const companyId = session.company_id || 1;

        const fromD = self.getEl('vub_from_date').value;
        const toD = self.getEl('vub_to_date').value;

        let url = `api/vendor_balances.php?action=get_balances&company_id=${companyId}&_cb=${Date.now()}`;
        if (fromD) url += `&from_date=${fromD}`;
        if (toD) url += `&to_date=${toD}`;

        if (self.getEl('vub_chk_vendor_type').checked && self.getEl('vub_sel_vendor_type').value) {
            url += `&vendor_type_id=${self.getEl('vub_sel_vendor_type').value}`;
        }

        const chkZero = self.getEl('vub_chk_zero_balance');
        if (chkZero) {
            url += `&show_zero_balance=${chkZero.checked}`;
        }

        const tbody = self.getEl('vub_tbody');
        if (tbody) tbody.innerHTML = '<tr><td colspan="10" class="text-center" style="padding:24px; color:#64748b;">Loading...</td></tr>';

        try {
            const res = await fetch(url);
            const data = await res.json();
            if (data.error) {
                alert(data.error);
                return;
            }
            self.currentData = data.balances || [];
            self.renderTable();
        } catch (e) {
            console.error(e);
            if (tbody) tbody.innerHTML = `<tr><td colspan="10" class="text-center" style="color:red; padding:20px;">Error: ${self.escapeHtml(e.message)}</td></tr>`;
        }
    },

    formatAmt: function(amt) {
        if (!amt || isNaN(amt) || amt === 0) return '0.00';
        return parseFloat(amt).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    },

    openLedgerForRow: function(row) {
        if (!row) return;
        if (window.hideAllDropdowns) window.hideAllDropdowns();
        openModularPopup('Navigation/Reports/view_account_ledger.html', 'fa-book', 'Account Ledger', () => {
            if (window.AccountLedgerModule) {
                window.AccountLedgerModule.init();
                setTimeout(() => {
                    if (typeof window.AccountLedgerModule.selectAccount === 'function') {
                        window.AccountLedgerModule.selectAccount(row.account_id, row.account_code, row.account_name);
                    }
                    if (typeof window.AccountLedgerModule.fetchLedger === 'function') {
                        window.AccountLedgerModule.fetchLedger();
                    }
                }, 500);
            }
        }, 'View Account Ledger', true, true);
    },

    renderTable: function() {
        const self = window.VendorBalancesModule;
        const tbody = self.getEl('vub_tbody');
        if (!tbody) return;

        tbody.innerHTML = '';

        let totOb = 0, totDr = 0, totCr = 0, totCb = 0;

        if (self.currentData.length === 0) {
            tbody.innerHTML = '<tr><td colspan="10" class="text-center" style="padding:24px; color:#64748b; font-style:italic;">No balances found for this period.</td></tr>';
        } else {
            const grpChk = self.getEl('vub_chk_group');
            const toggleBtn = self.getEl('vub_btn_toggle_all');
            if (grpChk && !grpChk.dataset.bound) {
                grpChk.dataset.bound = '1';
                grpChk.addEventListener('change', () => {
                    if (toggleBtn) toggleBtn.style.display = grpChk.checked ? 'inline-block' : 'none';
                    self.renderTable();
                });
            }
            if (toggleBtn && !toggleBtn.dataset.bound) {
                toggleBtn.dataset.bound = '1';
                toggleBtn.addEventListener('click', () => {
                    self.allGroupsExpanded = !self.allGroupsExpanded;
                    toggleBtn.textContent = self.allGroupsExpanded ? 'Collapse All' : 'Expand All';
                    self.renderTable();
                });
            }

            const buildRowHtml = (row, index) => {
                const ob = parseFloat(row.opening_balance || 0);
                const dr = parseFloat(row.debit || 0);
                const cr = parseFloat(row.credit || 0);
                const cb = parseFloat(row.closing_balance || 0);

                const signedOb = row.ob_status === 'Credit' ? -ob : ob;
                totOb += signedOb;
                totDr += dr;
                totCr += cr;

                const signedCb = row.cb_status === 'Credit' ? -cb : cb;
                totCb += signedCb;

                return `<tr data-idx="${index}" style="cursor:pointer;">
                    <td class="text-center"><i class="fas fa-caret-right" style="color:#94a3b8;"></i></td>
                    <td>${self.escapeHtml(row.account_code || '')}</td>
                    <td>${self.escapeHtml(row.account_name || '')}</td>
                    <td class="text-right">${self.formatAmt(ob)}</td>
                    <td class="text-center">${self.escapeHtml(row.ob_status || '')}</td>
                    <td class="text-right">${self.formatAmt(dr)}</td>
                    <td class="text-right">${self.formatAmt(cr)}</td>
                    <td class="text-right">${self.formatAmt(cb)}</td>
                    <td class="text-center">${self.escapeHtml(row.cb_status || '')}</td>
                    <td></td>
                </tr>`;
            };

            if (grpChk && grpChk.checked && typeof window.renderGroupedBalanceTable === 'function') {
                const buildRow = (row, index) => {
                    const tpl = document.createElement('tbody');
                    tpl.innerHTML = buildRowHtml(row, index);
                    return tpl.firstElementChild;
                };
                window.renderGroupedBalanceTable({
                    tbody,
                    data: self.currentData,
                    isGrouped: true,
                    allExpanded: !!self.allGroupsExpanded,
                    formatAmt: self.formatAmt,
                    buildRowFn: buildRow,
                    defaultGroup: 'Other Vendors'
                });
            } else {
                const rowsHtml = new Array(self.currentData.length);
                for (let i = 0; i < self.currentData.length; i++) {
                    rowsHtml[i] = buildRowHtml(self.currentData[i], i);
                }
                tbody.innerHTML = rowsHtml.join('');
            }
        }

        self.getEl('vub_tot_ob').textContent = self.formatAmt(Math.abs(totOb));
        self.getEl('vub_tot_dr').textContent = self.formatAmt(totDr);
        self.getEl('vub_tot_cr').textContent = self.formatAmt(totCr);
        self.getEl('vub_tot_cb').textContent = self.formatAmt(Math.abs(totCb));

        self.getEl('vub_tot_obs_wrap').textContent = totOb < 0 ? 'Credit' : 'Debit';
        self.getEl('vub_tot_cbs_wrap').textContent = totCb < 0 ? 'Credit' : 'Debit';

        setTimeout(() => self.alignTotals(), 50);

        if (!tbody.dataset.delegatedBound) {
            tbody.dataset.delegatedBound = '1';

            tbody.addEventListener('click', (e) => {
                const tr = e.target.closest('tr[data-idx]');
                if (!tr) return;
                tbody.querySelectorAll('tr.selected').forEach(r => r.classList.remove('selected'));
                tr.classList.add('selected');
            });

            tbody.addEventListener('dblclick', (e) => {
                const tr = e.target.closest('tr[data-idx]');
                if (!tr) return;
                const idx = parseInt(tr.dataset.idx, 10);
                if (!isNaN(idx) && self.currentData[idx]) {
                    self.openLedgerForRow(self.currentData[idx]);
                }
            });
        }

        const container = self.getEl('vub_table_container');
        if (container && !container.hasAttribute('data-key-bound')) {
            container.setAttribute('data-key-bound', 'true');
            let lastKeyTime = 0;
            container.addEventListener('keydown', (e) => {
                if (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'Enter') {
                    e.preventDefault();
                    e.stopImmediatePropagation();
                    const now = Date.now();
                    if (now - lastKeyTime < 45) return;
                    lastKeyTime = now;
                } else {
                    return;
                }

                const rows = Array.from(tbody.querySelectorAll('tr[data-idx]'));
                if (rows.length === 0) return;
                let activeIdx = rows.findIndex(r => r.classList.contains('selected'));

                if (e.key === 'ArrowDown') {
                    const nextIdx = activeIdx < 0 ? 0 : Math.min(activeIdx + 1, rows.length - 1);
                    if (activeIdx >= 0) rows[activeIdx].classList.remove('selected');
                    rows[nextIdx].classList.add('selected');
                    rows[nextIdx].scrollIntoView({ block: 'nearest' });
                } else if (e.key === 'ArrowUp') {
                    if (activeIdx > 0) {
                        rows[activeIdx].classList.remove('selected');
                        rows[activeIdx - 1].classList.add('selected');
                        rows[activeIdx - 1].scrollIntoView({ block: 'nearest' });
                    }
                } else if (e.key === 'Enter') {
                    if (activeIdx >= 0) {
                        const idx = parseInt(rows[activeIdx].dataset.idx, 10);
                        if (!isNaN(idx) && self.currentData[idx]) {
                            self.openLedgerForRow(self.currentData[idx]);
                        }
                    }
                }
            });

            let resizeTimer = null;
            window.addEventListener('resize', () => {
                clearTimeout(resizeTimer);
                resizeTimer = setTimeout(self.alignTotals, 60);
            });
        }
    },

    alignTotals: function() {
        const table = document.getElementById('vub_table');
        if (!table) return;
        const ths = table.querySelectorAll('thead th');
        if (ths.length < 10) return;

        const setWidth = (id, width) => {
            const el = document.getElementById(id);
            if (el) {
                el.style.width = width + 'px';
                el.style.minWidth = width + 'px';
                el.style.maxWidth = width + 'px';
                el.style.flexShrink = '0';
            }
        };

        setWidth('vub_tot_label', ths[0].offsetWidth + ths[1].offsetWidth + ths[2].offsetWidth);
        setWidth('vub_tot_ob_wrap', ths[3].offsetWidth);
        setWidth('vub_tot_obs_wrap', ths[4].offsetWidth);
        setWidth('vub_tot_dr_wrap', ths[5].offsetWidth);
        setWidth('vub_tot_cr_wrap', ths[6].offsetWidth);
        setWidth('vub_tot_cb_wrap', ths[7].offsetWidth);
        setWidth('vub_tot_cbs_wrap', ths[8].offsetWidth);
        setWidth('vub_tot_end_wrap', ths[9].offsetWidth);
    },

    exportToExcel: function() {
        const self = window.VendorBalancesModule;
        if (!self.currentData || self.currentData.length === 0) {
            alert('No data to export.');
            return;
        }

        let csvContent = "data:text/csv;charset=utf-8,";
        csvContent += "Account Code,Account Name,Opening Balance,Status,Debit,Credit,Closing Balance,Status\r\n";

        self.currentData.forEach(row => {
            const ob = parseFloat(row.opening_balance || 0);
            const dr = parseFloat(row.debit || 0);
            const cr = parseFloat(row.credit || 0);
            const cb = parseFloat(row.closing_balance || 0);

            const rowData = [
                `"${row.account_code || ''}"`,
                `"${(row.account_name || '').replace(/"/g, '""')}"`,
                ob.toFixed(2),
                `"${row.ob_status || ''}"`,
                dr.toFixed(2),
                cr.toFixed(2),
                cb.toFixed(2),
                `"${row.cb_status || ''}"`
            ];
            csvContent += rowData.join(",") + "\r\n";
        });

        const encodedUri = encodeURI(csvContent);
        const link = document.createElement("a");
        link.setAttribute("href", encodedUri);
        link.setAttribute("download", "Vendor_Balances_Report.csv");
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    },

    printReport: function() {
        const self = window.VendorBalancesModule;
        if (self.currentData.length === 0) {
            alert('No data to print. Please display the report first.');
            return;
        }

        const session = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
        const companyName = session.company_name || 'SOFTIFYX TECHNOLOGIES';
        const actualLogo = (typeof window.getCompanyLogo === 'function') ? window.getCompanyLogo() : ((typeof logoData !== 'undefined' && logoData) ? logoData : 'assets/logos/logo.png');
        const baseUrl = window.location.origin + window.location.pathname.replace(/[^/]*$/, '');
        const themePrimary = getComputedStyle(document.documentElement).getPropertyValue('--theme-primary').trim() || '#1F4E79';

        const fDate = self.getEl('vub_from_date').value;
        const tDate = self.getEl('vub_to_date').value;
        let periodStr = 'All Dates (As of Today)';
        if (fDate && tDate) periodStr = `Period: ${fDate} to ${tDate}`;
        else if (fDate) periodStr = `From: ${fDate}`;
        else if (tDate) periodStr = `Up to: ${tDate}`;

        let html = `<!DOCTYPE html><html><head><title>Vendor Balances</title><base href="${baseUrl}">
        <style>
            @page { margin: 0.5cm; }
            body { font-family: 'Segoe UI', Arial, sans-serif; font-size: 11px; padding: 16px; margin: 0; color: #1e293b; }
            .hdr { display: flex; align-items: center; justify-content: space-between; margin-bottom: 14px; padding-bottom: 10px; border-bottom: 2px solid ${themePrimary}; }
            .hdr-left { width: 120px; }
            .hdr-center { flex: 1; text-align: center; }
            .hdr-right { width: 120px; text-align: right; font-size: 10px; color: #64748b; }
            .hdr h1 { margin: 0; font-size: 18px; color: ${themePrimary}; }
            .hdr h2 { margin: 3px 0; font-size: 14px; color: #334155; }
            table { width: 100%; border-collapse: collapse; margin-bottom: 16px; }
            th, td { border: 1px solid #cbd5e1; padding: 5px 6px; }
            th { background: ${themePrimary}; color: #ffffff; font-weight: 600; text-align: center; }
            .text-right { text-align: right; }
            .text-center { text-align: center; }
            .tot-row { background: #f1f5f9; font-weight: bold; }
        </style></head><body>`;

        html += `
        <div class="hdr">
            <div class="hdr-left"><img src="${actualLogo}" style="max-height:60px;"></div>
            <div class="hdr-center"><h1>${self.escapeHtml(companyName)}</h1><h2>Vendor Balances</h2><div>${self.escapeHtml(periodStr)}</div></div>
            <div class="hdr-right">Printed: ${new Date().toLocaleDateString('en-GB')}</div>
        </div>`;

        html += `
        <table>
            <thead>
                <tr>
                    <th style="width:100px; text-align:left;">Account Code</th>
                    <th style="text-align:left;">Account Name</th>
                    <th class="text-right" style="width:95px;">Opening Balance</th>
                    <th class="text-center" style="width:50px;">Status</th>
                    <th class="text-right" style="width:95px;">Debit</th>
                    <th class="text-right" style="width:95px;">Credit</th>
                    <th class="text-right" style="width:95px;">Closing Balance</th>
                    <th class="text-center" style="width:50px;">Status</th>
                </tr>
            </thead>
            <tbody>`;

        let totOb = 0, totDr = 0, totCr = 0, totCb = 0;
        const bodyRows = [];
        self.currentData.forEach(row => {
            const ob = parseFloat(row.opening_balance || 0);
            const dr = parseFloat(row.debit || 0);
            const cr = parseFloat(row.credit || 0);
            const cb = parseFloat(row.closing_balance || 0);

            const signedOb = row.ob_status === 'Credit' ? -ob : ob;
            totOb += signedOb;
            totDr += dr;
            totCr += cr;

            const signedCb = row.cb_status === 'Credit' ? -cb : cb;
            totCb += signedCb;

            bodyRows.push(`<tr>
                <td>${self.escapeHtml(row.account_code || '')}</td>
                <td>${self.escapeHtml(row.account_name || '')}</td>
                <td class="text-right">${self.formatAmt(ob)}</td>
                <td class="text-center">${self.escapeHtml(row.ob_status || '')}</td>
                <td class="text-right">${self.formatAmt(dr)}</td>
                <td class="text-right">${self.formatAmt(cr)}</td>
                <td class="text-right">${self.formatAmt(cb)}</td>
                <td class="text-center">${self.escapeHtml(row.cb_status || '')}</td>
            </tr>`);
        });

        html += bodyRows.join('');
        html += `
            </tbody>
            <tfoot>
                <tr class="tot-row">
                    <td colspan="2" class="text-right">Totals:</td>
                    <td class="text-right">${self.formatAmt(Math.abs(totOb))}</td>
                    <td class="text-center">${totOb < 0 ? 'Credit' : 'Debit'}</td>
                    <td class="text-right">${self.formatAmt(totDr)}</td>
                    <td class="text-right">${self.formatAmt(totCr)}</td>
                    <td class="text-right">${self.formatAmt(Math.abs(totCb))}</td>
                    <td class="text-center">${totCb < 0 ? 'Credit' : 'Debit'}</td>
                </tr>
            </tfoot>
        </table>
        </body></html>`;

        const printWindow = window.open('', '_blank', 'width=1000,height=700');
        printWindow.document.write(html);
        printWindow.document.close();
        printWindow.focus();
        setTimeout(() => { printWindow.print(); }, 800);
    }
};

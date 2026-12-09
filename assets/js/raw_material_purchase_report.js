/**
 * Raw Material Purchase History & Rate Trend Report
 * Compares Per KG & Per Bag purchase rates chronologically with previous purchase variance.
 */
window.RawMaterialPurchaseReport = {
    meta: null,
    lastData: null,
    activeView: 'history',
    debounceTimer: null,

    getCompanyId: function() {
        try {
            const s = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
            return s.company_id || 1;
        } catch (e) { return 1; }
    },

    init: async function() {
        await this.loadMeta();
        this.applyPreset('this_month', false);
        await this.loadReport();
    },

    loadMeta: async function() {
        try {
            const res = await fetch(`api/raw_material_purchase_report.php?action=get_meta&company_id=${this.getCompanyId()}&_t=${Date.now()}`);
            const data = await res.json();
            if (data.status === 'success') {
                this.meta = data;
                const rawOnly = document.getElementById('rmpr_raw_only')?.checked ?? true;
                const itemList = rawOnly ? (data.raw_materials || []) : (data.all_items || []);
                this.populateDropdown('rmpr_item_filter', itemList, 'id', 'name', rawOnly ? 'All Raw Materials' : 'All Inventory Items', true);
                this.populateDropdown('rmpr_vendor_filter', data.suppliers || [], 'id', 'name', 'All Suppliers', true);

                const fromEl = document.getElementById('rmpr_from_date');
                const toEl = document.getElementById('rmpr_to_date');
                if (fromEl && !fromEl.value) fromEl.value = data.default_from_date || '';
                if (toEl && !toEl.value) toEl.value = data.default_to_date || '';
            }
        } catch (e) {
            console.error('RawMaterialPurchaseReport: loadMeta error:', e);
        }
    },

    populateDropdown: function(elId, list, valKey, lblKey, defaultText, showCode = false) {
        const el = document.getElementById(elId);
        if (!el) return;
        const prevVal = el.value;
        let html = `<option value="">${defaultText}</option>`;
        list.forEach(item => {
            const prefix = (showCode && item.code) ? `[${item.code}] ` : '';
            html += `<option value="${item[valKey]}">${prefix}${item[lblKey]}</option>`;
        });
        el.innerHTML = html;
        if (prevVal && list.some(x => String(x[valKey]) === String(prevVal))) {
            el.value = prevVal;
        }
    },

    applyPreset: function(forcePreset = null, triggerLoad = true) {
        const presetEl = document.getElementById('rmpr_preset');
        const fromEl = document.getElementById('rmpr_from_date');
        const toEl = document.getElementById('rmpr_to_date');
        if (!presetEl || !fromEl || !toEl) return;

        if (forcePreset) presetEl.value = forcePreset;
        const p = presetEl.value;
        const now = new Date();
        const fmt = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

        if (p === 'this_month') {
            fromEl.value = fmt(new Date(now.getFullYear(), now.getMonth(), 1));
            toEl.value = fmt(now);
        } else if (p === 'last_month') {
            fromEl.value = fmt(new Date(now.getFullYear(), now.getMonth() - 1, 1));
            toEl.value = fmt(new Date(now.getFullYear(), now.getMonth(), 0));
        } else if (p === 'last_90') {
            const start = new Date(now);
            start.setMonth(start.getMonth() - 3);
            fromEl.value = fmt(start);
            toEl.value = fmt(now);
        } else if (p === 'this_year') {
            const fyYear = now.getMonth() >= 6 ? now.getFullYear() : now.getFullYear() - 1;
            fromEl.value = `${fyYear}-07-01`;
            toEl.value = fmt(now);
        } else if (p === 'all_time') {
            fromEl.value = '';
            toEl.value = '';
        }
        if (triggerLoad) this.loadReport();
    },

    onManualDateChange: function() {
        const presetEl = document.getElementById('rmpr_preset');
        if (presetEl) presetEl.value = 'custom';
        this.loadReport();
    },

    onRawOnlyChange: function() {
        if (this.meta) {
            const rawOnly = document.getElementById('rmpr_raw_only')?.checked ?? true;
            const itemList = rawOnly ? (this.meta.raw_materials || []) : (this.meta.all_items || []);
            this.populateDropdown('rmpr_item_filter', itemList, 'id', 'name', rawOnly ? 'All Raw Materials' : 'All Inventory Items', true);
        }
        this.loadReport();
    },

    debouncedLoad: function() {
        clearTimeout(this.debounceTimer);
        this.debounceTimer = setTimeout(() => this.loadReport(), 280);
    },

    switchView: function(view) {
        this.activeView = view;
        const vHist = document.getElementById('rmpr_view_history');
        const vSum  = document.getElementById('rmpr_view_summary');
        const bHist = document.getElementById('rmpr_tab_history');
        const bSum  = document.getElementById('rmpr_tab_summary');

        if (view === 'summary') {
            if (vHist) vHist.style.display = 'none';
            if (vSum)  vSum.style.display  = 'block';
            if (bHist) bHist.classList.remove('active');
            if (bSum)  bSum.classList.add('active');
        } else {
            if (vHist) vHist.style.display = 'block';
            if (vSum)  vSum.style.display  = 'none';
            if (bHist) bHist.classList.add('active');
            if (bSum)  bSum.classList.remove('active');
        }
    },

    drillToMaterial: function(itemId) {
        const itemSel = document.getElementById('rmpr_item_filter');
        if (itemSel) itemSel.value = String(itemId);
        this.switchView('history');
        this.loadReport();
    },

    loadReport: async function() {
        const fromDate   = document.getElementById('rmpr_from_date')?.value || '';
        const toDate     = document.getElementById('rmpr_to_date')?.value || '';
        const itemId     = document.getElementById('rmpr_item_filter')?.value || '';
        const vendorId   = document.getElementById('rmpr_vendor_filter')?.value || '';
        const taxFilter  = document.getElementById('rmpr_tax_filter')?.value || 'all';
        const rateBasis  = document.getElementById('rmpr_rate_basis')?.value || 'excl_tax';
        const diffFilter = document.getElementById('rmpr_diff_filter')?.value || 'all';
        const sortOrder  = document.getElementById('rmpr_sort_order')?.value || 'desc';
        const rawOnly    = document.getElementById('rmpr_raw_only')?.checked ? 1 : 0;
        const search     = document.getElementById('rmpr_search')?.value.trim() || '';

        const badge = document.getElementById('rmpr_period_badge');
        if (badge) {
            badge.textContent = (fromDate && toDate) ? `${fromDate} to ${toDate}` : (fromDate ? `From ${fromDate}` : 'All Time');
        }

        const params = new URLSearchParams({
            action: 'get_report',
            company_id: this.getCompanyId(),
            from_date: fromDate,
            to_date: toDate,
            item_id: itemId,
            vendor_id: vendorId,
            tax_filter: taxFilter,
            rate_basis: rateBasis,
            diff_filter: diffFilter,
            raw_only: rawOnly,
            sort: sortOrder,
            search: search,
            _t: Date.now()
        });

        try {
            const res = await fetch(`api/raw_material_purchase_report.php?${params.toString()}`);
            const data = await res.json();
            if (data.status === 'success') {
                this.lastData = data;
                this.renderKpis(data.summary || {});
                this.renderHistoryTable(data.rows || []);
                this.renderMaterialSummary(data.item_summary || []);
            } else {
                console.error('Report error:', data.message);
            }
        } catch (e) {
            console.error('RawMaterialPurchaseReport: loadReport error:', e);
        }
    },

    fmtNum: function(n, dec = 2) {
        return parseFloat(n || 0).toLocaleString('en-US', { minimumFractionDigits: dec, maximumFractionDigits: dec });
    },

    renderDiffCell: function(diffKg, diffPct) {
        if (diffKg === null || diffKg === undefined) {
            return `<td class="rmpr-num rmpr-diff-flat" title="First recorded purchase for this material">Initial Rate</td>`;
        }
        const cls = diffKg > 0.005 ? 'rmpr-diff-up' : (diffKg < -0.005 ? 'rmpr-diff-down' : 'rmpr-diff-flat');
        const arrow = diffKg > 0.005 ? '▲ +' : (diffKg < -0.005 ? '▼ ' : '');
        const pctStr = (diffPct !== null && diffPct !== undefined) ? ` (${diffPct > 0 ? '+' : ''}${parseFloat(diffPct).toFixed(2)}%)` : '';
        return `<td class="rmpr-num ${cls}">${arrow}${this.fmtNum(diffKg, 2)}${pctStr}</td>`;
    },

    renderKpis: function(s) {
        const el = (id, txt) => { const n = document.getElementById(id); if (n) n.textContent = txt; };
        el('rmpr_kpi_bills', `${s.total_bills || 0} Bills`);
        el('rmpr_kpi_materials', `${s.total_materials || 0} Materials (${s.total_rows || 0} Entries)`);
        el('rmpr_kpi_kg', `${this.fmtNum(s.total_kg, 2)} Kg`);
        el('rmpr_kpi_bags', `${this.fmtNum(s.total_bags, 2)} Bags`);
        el('rmpr_kpi_avg', `Rs. ${this.fmtNum(s.avg_rate_kg, 2)}`);
        el('rmpr_kpi_tot_amt', `Total: Rs. ${this.fmtNum(s.total_amount, 0)}`);
        el('rmpr_kpi_min', `Rs. ${this.fmtNum(s.min_rate_kg, 2)}`);
        el('rmpr_kpi_min_meta', s.min_meta || '-');
        el('rmpr_kpi_max', `Rs. ${this.fmtNum(s.max_rate_kg, 2)}`);
        el('rmpr_kpi_max_meta', s.max_meta || '-');

        const diffEl = document.getElementById('rmpr_kpi_diff');
        if (diffEl) {
            if (s.latest_diff_kg === null || s.latest_diff_kg === undefined) {
                diffEl.textContent = 'Initial';
                diffEl.style.color = '#475569';
            } else {
                const d = parseFloat(s.latest_diff_kg);
                const p = s.latest_diff_pct !== null ? ` (${d > 0 ? '+' : ''}${parseFloat(s.latest_diff_pct).toFixed(2)}%)` : '';
                diffEl.textContent = `${d > 0 ? '▲ +' : (d < 0 ? '▼ ' : '')}Rs. ${this.fmtNum(d, 2)}${p}`;
                diffEl.style.color = d > 0.005 ? '#dc2626' : (d < -0.005 ? '#15803d' : '#475569');
            }
        }
        el('rmpr_kpi_diff_meta', s.latest_meta || '-');
    },

    renderHistoryTable: function(rows) {
        const tbody = document.getElementById('rmpr_history_tbody');
        if (!tbody) return;
        if (rows.length === 0) {
            tbody.innerHTML = `<tr><td colspan="12" style="text-align:center; padding:25px; color:#94a3b8;">Selected period ya filters mein koi Raw Material purchase nahi mili.</td></tr>`;
            return;
        }

        let html = '';
        rows.forEach((r, idx) => {
            const taxBadge = r.is_tax_invoice
                ? `<span style="background:#dbeafe; color:#1d4ed8; padding:1px 4px; border-radius:3px; font-size:9px; font-weight:700; margin-left:3px;">TAX</span>`
                : '';
            const prevKgHtml = r.prev_rate_kg !== null
                ? `<span title="Prev Bill: ${r.prev_bill || '-'} (${r.prev_date || '-'})">${this.fmtNum(r.prev_rate_kg, 2)}</span>`
                : `<span style="color:#94a3b8;">-</span>`;

            html += `
                <tr>
                    <td style="text-align:center; color:#64748b;">${idx + 1}</td>
                    <td style="font-weight:600; white-space:nowrap;">${r.invoice_date}</td>
                    <td style="font-weight:700; color:#1e3a8a; white-space:nowrap;">${r.bill_no}${taxBadge}</td>
                    <td style="font-weight:700; color:#0f172a;">${r.item_name} <span style="color:#64748b; font-size:9.5px; font-weight:600;">(${r.kg_per_bag}kg/bag)</span></td>
                    <td>${r.vendor_name}</td>
                    <td class="rmpr-num" style="font-weight:600;">${this.fmtNum(r.bags, 2)}</td>
                    <td class="rmpr-num" style="font-weight:600;">${this.fmtNum(r.total_kg, 2)}</td>
                    <td class="rmpr-num" style="font-weight:700;">${this.fmtNum(r.rate_bag, 2)}</td>
                    <td class="rmpr-num" style="font-weight:800; color:#1e3a8a; background:#eff6ff;">${this.fmtNum(r.rate_kg, 2)}</td>
                    <td class="rmpr-num" style="color:#475569;">${prevKgHtml}</td>
                    ${this.renderDiffCell(r.diff_kg, r.diff_pct)}
                    <td class="rmpr-num" style="font-weight:700;">${this.fmtNum(r.amount, 2)}</td>
                </tr>
            `;
        });
        tbody.innerHTML = html;
    },

    renderMaterialSummary: function(list) {
        const tbody = document.getElementById('rmpr_summary_tbody');
        if (!tbody) return;
        if (list.length === 0) {
            tbody.innerHTML = `<tr><td colspan="14" style="text-align:center; padding:25px; color:#94a3b8;">No material summary available for selected filters.</td></tr>`;
            return;
        }

        let html = '';
        list.forEach((m, idx) => {
            html += `
                <tr>
                    <td style="text-align:center; color:#64748b;">${idx + 1}</td>
                    <td style="font-weight:700;">${m.item_code || '-'}</td>
                    <td style="font-weight:700; color:#0f172a;">${m.item_name}</td>
                    <td>${m.category_name || '-'}</td>
                    <td class="rmpr-num" style="font-weight:700;">${m.purchases_count}</td>
                    <td class="rmpr-num">${this.fmtNum(m.total_bags, 2)}</td>
                    <td class="rmpr-num" style="font-weight:600;">${this.fmtNum(m.total_kg, 2)}</td>
                    <td class="rmpr-num" style="color:#15803d; font-weight:700;">${this.fmtNum(m.min_rate_kg, 2)}</td>
                    <td class="rmpr-num" style="font-weight:700;">${this.fmtNum(m.avg_rate_kg, 2)}</td>
                    <td class="rmpr-num" style="color:#dc2626; font-weight:700;">${this.fmtNum(m.max_rate_kg, 2)}</td>
                    <td class="rmpr-num" style="background:#f0fdf4; color:#15803d; font-weight:800;">${this.fmtNum(m.latest_rate_kg, 2)}</td>
                    <td class="rmpr-num" style="font-weight:700;">${this.fmtNum(m.latest_rate_bag, 2)}</td>
                    ${this.renderDiffCell(m.period_diff_kg, m.period_diff_pct)}
                    <td style="text-align:center;">
                        <button type="button" class="rmpr-btn" style="height:22px; padding:0 8px; font-size:10px;" onclick="window.RawMaterialPurchaseReport.drillToMaterial(${m.item_id})">
                            <i class="fas fa-eye"></i> Bills
                        </button>
                    </td>
                </tr>
            `;
        });
        tbody.innerHTML = html;
    },

    exportExcel: function() {
        const tblId = this.activeView === 'summary' ? 'rmpr_summary_table' : 'rmpr_history_table';
        const table = document.getElementById(tblId);
        if (!table) return;
        const csv = [];
        table.querySelectorAll('tr').forEach(r => {
            const cols = [];
            r.querySelectorAll('th, td').forEach(c => {
                cols.push(`"${String(c.innerText || '').replace(/(\r\n|\n|\r)/gm, ' ').replace(/"/g, '""').trim()}"`);
            });
            if (cols.length > 0) csv.push(cols.join(','));
        });
        const uri = 'data:text/csv;charset=utf-8,\uFEFF' + encodeURIComponent(csv.join('\n'));
        const a = document.createElement('a');
        a.href = uri;
        a.download = `Raw_Material_Purchase_Trend_${new Date().toISOString().slice(0, 10)}.csv`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
    },

    printReport: function() {
        const co = this.meta?.company || {};
        const compName = co.name || 'SOFTIFYX ERP';
        const periodTxt = document.getElementById('rmpr_period_badge')?.textContent || '';
        const tblId = this.activeView === 'summary' ? 'rmpr_summary_table' : 'rmpr_history_table';
        const table = document.getElementById(tblId);
        if (!table) return;

        const win = window.open('', '_blank', 'width=1100,height=780');
        win.document.write(`
            <!DOCTYPE html>
            <html>
            <head>
                <meta charset="utf-8">
                <title>Raw Material Purchase &amp; Rate Trend - ${compName}</title>
                <style>
                    @page { size: A4 landscape; margin: 10mm; }
                    body { font-family: Arial, sans-serif; color: #0f172a; margin: 0; font-size: 10.5px; }
                    .hdr { display:flex; justify-content:space-between; align-items:flex-end; border-bottom:2px solid #1F4E79; padding-bottom:6px; margin-bottom:10px; }
                    .title { font-size: 16px; font-weight: 800; color: #1F4E79; }
                    table { width: 100%; border-collapse: collapse; }
                    th { background: #1F4E79; color: #fff; padding: 5px 6px; border: 1px solid #0f172a; font-size: 10px; }
                    td { padding: 4px 6px; border: 1px solid #cbd5e1; font-size: 10px; }
                    .rmpr-num { text-align: right; }
                    .rmpr-diff-up { color: #dc2626; font-weight: 700; }
                    .rmpr-diff-down { color: #15803d; font-weight: 700; }
                    .rmpr-diff-flat { color: #64748b; }
                    button { display: none; }
                </style>
            </head>
            <body>
                <div class="hdr">
                    <div>
                        <div class="title">${compName}</div>
                        <div style="font-weight:700; font-size:12px;">Raw Material Purchase History &amp; Rate Trend (${this.activeView === 'summary' ? 'Material Summary' : 'Purchase Comparison'})</div>
                    </div>
                    <div style="font-weight:700;">Period: ${periodTxt}</div>
                </div>
                ${table.outerHTML}
            </body>
            </html>
        `);
        win.document.close();
        win.focus();
        setTimeout(() => win.print(), 450);
    }
};

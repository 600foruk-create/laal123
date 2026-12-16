/**
 * Raw Material Purchase History & Rate Trend Report
 * Compares Per KG & Per Bag purchase rates chronologically with previous purchase variance.
 */
window.RawMaterialPurchaseReport = {
    meta: null,
    lastData: null,
    activeView: 'history',
    debounceTimer: null,
    comboState: {
        item:   { list: [], allLabel: 'All Raw Materials', inputId: 'rmpr_item_search', hiddenId: 'rmpr_item_filter', clearId: 'rmpr_item_clear', ddId: 'rmpr_item_dropdown', activeIdx: -1 },
        vendor: { list: [], allLabel: 'All Suppliers',     inputId: 'rmpr_vendor_search', hiddenId: 'rmpr_vendor_filter', clearId: 'rmpr_vendor_clear', ddId: 'rmpr_vendor_dropdown', activeIdx: -1 }
    },
    outsideClickBound: false,

    getCompanyId: function() {
        try {
            const s = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
            return s.company_id || 1;
        } catch (e) { return 1; }
    },

    init: async function() {
        this.bindOutsideClick();
        this.enhanceAllSelects();
        this.bindTableSelectionAndKeys();
        await this.loadMeta();
        this.applyPreset('this_month', false);
        this.syncAllCustomSelects();
        await this.loadReport();
    },

    bindOutsideClick: function() {
        if (this.outsideClickBound) return;
        this.outsideClickBound = true;
        document.addEventListener('mousedown', (e) => {
            ['item', 'vendor'].forEach(key => {
                const combo = document.getElementById(key === 'item' ? 'rmpr_item_combo' : 'rmpr_vendor_combo');
                if (combo && !combo.contains(e.target)) {
                    this.closeCombo(key, true);
                }
            });
            if (!e.target.closest('.custom-select-dropdown')) {
                document.querySelectorAll('#rmpr_root .custom-select-dropdown.open').forEach(dd => dd.classList.remove('open'));
            }
        });
    },

    loadMeta: async function() {
        try {
            const res = await fetch(`api/raw_material_purchase_report.php?action=get_meta&company_id=${this.getCompanyId()}&_t=${Date.now()}`);
            const data = await res.json();
            if (data.status === 'success') {
                this.meta = data;
                const rawOnly = document.getElementById('rmpr_raw_only')?.checked ?? true;
                this.setComboData('item', rawOnly ? (data.raw_materials || []) : (data.all_items || []), rawOnly ? 'All Raw Materials' : 'All Inventory Items');
                this.setComboData('vendor', data.suppliers || [], 'All Suppliers');

                const fromEl = document.getElementById('rmpr_from_date');
                const toEl = document.getElementById('rmpr_to_date');
                if (fromEl && !fromEl.value) fromEl.value = data.default_from_date || '';
                if (toEl && !toEl.value) toEl.value = data.default_to_date || '';
            }
        } catch (e) {
            console.error('RawMaterialPurchaseReport: loadMeta error:', e);
        }
    },

    setComboData: function(key, list, allLabel) {
        const cfg = this.comboState[key];
        if (!cfg) return;
        cfg.list = list || [];
        cfg.allLabel = allLabel || cfg.allLabel;
        const input = document.getElementById(cfg.inputId);
        const hidden = document.getElementById(cfg.hiddenId);
        if (input) input.placeholder = cfg.allLabel;
        if (hidden && hidden.value) {
            const found = cfg.list.find(x => String(x.id) === String(hidden.value));
            if (found) {
                this.syncComboDisplay(key, found);
            } else {
                this.selectComboOption(key, '', '', false);
            }
        }
    },

    formatOptionLabel: function(item) {
        if (!item) return '';
        return (item.code ? `[${item.code}] ` : '') + (item.name || '');
    },

    syncComboDisplay: function(key, item) {
        const cfg = this.comboState[key];
        const input = document.getElementById(cfg.inputId);
        const clear = document.getElementById(cfg.clearId);
        if (input) input.value = item ? this.formatOptionLabel(item) : '';
        if (clear) clear.style.display = item ? 'inline-block' : 'none';
    },

    openCombo: function(key, showAll = false) {
        const other = key === 'item' ? 'vendor' : 'item';
        this.closeCombo(other, true);
        const cfg = this.comboState[key];
        const input = document.getElementById(cfg.inputId);
        if (showAll && input && input.value) {
            input.select();
        }
        this.renderComboDropdown(key, showAll ? '' : (input?.value || ''));
    },

    toggleCombo: function(key) {
        const cfg = this.comboState[key];
        const dd = document.getElementById(cfg.ddId);
        if (dd && dd.style.display === 'block') {
            this.closeCombo(key, true);
        } else {
            this.openCombo(key, true);
            const input = document.getElementById(cfg.inputId);
            if (input) input.focus();
        }
    },

    closeCombo: function(key, restoreLabel = false) {
        const cfg = this.comboState[key];
        const dd = document.getElementById(cfg.ddId);
        if (dd) dd.style.display = 'none';
        cfg.activeIdx = -1;
        if (restoreLabel) {
            const hidden = document.getElementById(cfg.hiddenId);
            const curId = hidden?.value || '';
            const found = curId ? cfg.list.find(x => String(x.id) === String(curId)) : null;
            this.syncComboDisplay(key, found || null);
        }
    },

    filterCombo: function(key) {
        const cfg = this.comboState[key];
        const input = document.getElementById(cfg.inputId);
        const hidden = document.getElementById(cfg.hiddenId);
        const q = (input?.value || '').trim();
        if (!q && hidden && hidden.value) {
            hidden.value = '';
            const clear = document.getElementById(cfg.clearId);
            if (clear) clear.style.display = 'none';
            this.loadReport();
        }
        this.renderComboDropdown(key, q);
    },

    escHtml: function(str) {
        return String(str || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    },

    renderComboDropdown: function(key, query) {
        const cfg = this.comboState[key];
        const dd = document.getElementById(cfg.ddId);
        const hidden = document.getElementById(cfg.hiddenId);
        if (!dd) return;

        const q = (query || '').trim().toLowerCase();
        const curVal = hidden?.value || '';
        const matches = q
            ? cfg.list.filter(x => {
                const hay = `${x.code || ''} ${x.name || ''}`.toLowerCase();
                return hay.includes(q);
            })
            : cfg.list;

        let html = `<div class="rmpr-combo-opt rmpr-combo-opt-all ${curVal === '' ? 'active' : ''}" onmousedown="event.preventDefault(); window.RawMaterialPurchaseReport.selectComboOption('${key}', '', '')">${this.escHtml(cfg.allLabel)}</div>`;

        if (matches.length === 0) {
            html += `<div style="padding:8px 10px; font-size:11px; color:#94a3b8; font-style:italic;">No match found for "${this.escHtml(query)}"</div>`;
        } else {
            matches.slice(0, 120).forEach(item => {
                const lbl = this.formatOptionLabel(item);
                const encLbl = encodeURIComponent(lbl).split("'").join('%27');
                const isSel = String(curVal) === String(item.id);
                html += `<div class="rmpr-combo-opt ${isSel ? 'active' : ''}" data-val="${item.id}" onmousedown="event.preventDefault(); window.RawMaterialPurchaseReport.selectComboOption('${key}', '${item.id}', '${encLbl}')">${this.escHtml(lbl)}</div>`;
            });
            if (matches.length > 120) {
                html += `<div style="padding:5px 10px; font-size:10px; color:#64748b; background:#f8fafc;">Type to narrow down (${matches.length} items)...</div>`;
            }
        }
        dd.innerHTML = html;
        dd.style.display = 'block';
        cfg.activeIdx = -1;
    },

    selectComboOption: function(key, val, encodedLabel, triggerLoad = true) {
        const cfg = this.comboState[key];
        const hidden = document.getElementById(cfg.hiddenId);
        const input = document.getElementById(cfg.inputId);
        const clear = document.getElementById(cfg.clearId);
        if (hidden) hidden.value = val ? String(val) : '';
        if (input) input.value = val ? decodeURIComponent(encodedLabel || '') : '';
        if (clear) clear.style.display = val ? 'inline-block' : 'none';
        this.closeCombo(key, false);
        if (triggerLoad) this.loadReport();
    },

    onComboKeyDown: function(key, e) {
        const cfg = this.comboState[key];
        const dd = document.getElementById(cfg.ddId);
        if (!dd || dd.style.display !== 'block') {
            if (e.key === 'ArrowDown') {
                e.preventDefault();
                this.openCombo(key, true);
            }
            return;
        }
        const opts = dd.querySelectorAll('.rmpr-combo-opt');
        if (!opts.length) return;

        if (e.key === 'ArrowDown') {
            e.preventDefault();
            cfg.activeIdx = (cfg.activeIdx + 1) % opts.length;
        } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            cfg.activeIdx = (cfg.activeIdx <= 0) ? opts.length - 1 : cfg.activeIdx - 1;
        } else if (e.key === 'Enter') {
            e.preventDefault();
            const target = cfg.activeIdx >= 0 ? opts[cfg.activeIdx] : (opts.length > 1 ? opts[1] : opts[0]);
            if (target) target.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
            return;
        } else if (e.key === 'Escape') {
            e.preventDefault();
            this.closeCombo(key, true);
            return;
        } else {
            return;
        }
        opts.forEach((o, i) => o.classList.toggle('active', i === cfg.activeIdx));
        if (opts[cfg.activeIdx]) opts[cfg.activeIdx].scrollIntoView({ block: 'nearest' });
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
            this.setComboData('item', itemList, rawOnly ? 'All Raw Materials' : 'All Inventory Items');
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
        const list = this.comboState.item.list || [];
        const found = list.find(x => String(x.id) === String(itemId));
        if (found) {
            this.selectComboOption('item', found.id, encodeURIComponent(this.formatOptionLabel(found)), false);
        } else {
            const itemSel = document.getElementById('rmpr_item_filter');
            if (itemSel) itemSel.value = String(itemId);
        }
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
                ? `<span style="background:rgba(31, 78, 121, 0.12); color:var(--theme-primary, #1F4E79); padding:1px 4px; border-radius:3px; font-size:9px; font-weight:700; margin-left:3px;">TAX</span>`
                : '';
            const prevKgHtml = r.prev_rate_kg !== null
                ? `<span title="Prev Bill: ${r.prev_bill || '-'} (${r.prev_date || '-'})">${this.fmtNum(r.prev_rate_kg, 2)}</span>`
                : `<span style="color:#94a3b8;">-</span>`;

            html += `
                <tr tabindex="0">
                    <td style="text-align:center; color:#64748b;">${idx + 1}</td>
                    <td style="font-weight:600; white-space:nowrap;">${r.invoice_date}</td>
                    <td style="font-weight:700; color:var(--theme-primary, #1F4E79); white-space:nowrap;">${r.bill_no}${taxBadge}</td>
                    <td style="font-weight:700; color:#0f172a;">${r.item_name} <span style="color:#64748b; font-size:9.5px; font-weight:600;">(${r.kg_per_bag}kg/bag)</span></td>
                    <td>${r.vendor_name}</td>
                    <td class="rmpr-num" style="font-weight:600;">${this.fmtNum(r.bags, 2)}</td>
                    <td class="rmpr-num" style="font-weight:600;">${this.fmtNum(r.total_kg, 2)}</td>
                    <td class="rmpr-num" style="font-weight:700;">${this.fmtNum(r.rate_bag, 2)}</td>
                    <td class="rmpr-num" style="font-weight:800; color:var(--theme-primary, #1F4E79); background:rgba(31, 78, 121, 0.06);">${this.fmtNum(r.rate_kg, 2)}</td>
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
                <tr tabindex="0">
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
                    .hdr { display:flex; justify-content:space-between; align-items:flex-end; border-bottom:2px solid ${(getComputedStyle(document.documentElement).getPropertyValue('--theme-primary').trim() || '#1F4E79')}; padding-bottom:6px; margin-bottom:10px; }
                    .title { font-size: 16px; font-weight: 800; color: ${(getComputedStyle(document.documentElement).getPropertyValue('--theme-primary').trim() || '#1F4E79')}; }
                    table { width: 100%; border-collapse: collapse; }
                    th { background: ${(getComputedStyle(document.documentElement).getPropertyValue('--theme-primary').trim() || '#1F4E79')}; color: #fff; padding: 5px 6px; border: 1px solid #0f172a; font-size: 10px; }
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
    },

    bindTableSelectionAndKeys: function() {
        const root = document.getElementById('rmpr_root');
        if (!root) return;

        ['rmpr_history_tbody', 'rmpr_summary_tbody'].forEach(tbId => {
            const tb = document.getElementById(tbId);
            if (!tb || tb.dataset.rmprSelBound === '1') return;
            tb.dataset.rmprSelBound = '1';
            tb.addEventListener('click', (e) => {
                const tr = e.target.closest('tr');
                if (!tr || !tr.parentElement || tr.parentElement.id !== tbId) return;
                if (document.activeElement && ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement.tagName)) {
                    document.activeElement.blur();
                }
                const wasSel = tr.classList.contains('rmpr-row-selected');
                tb.querySelectorAll('tr.rmpr-row-selected').forEach(r => r.classList.remove('rmpr-row-selected'));
                if (!wasSel) {
                    tr.classList.add('rmpr-row-selected');
                    tr.focus();
                }
            });
        });

        if (!window._rmprArrowKeyBound) {
            window._rmprArrowKeyBound = true;
            document.addEventListener('keydown', (e) => {
                if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
                const r = document.getElementById('rmpr_root');
                if (!r || r.getBoundingClientRect().height === 0) return;
                const active = document.activeElement;
                if (active && (['INPUT', 'TEXTAREA', 'SELECT'].includes(active.tagName) || active.closest('.custom-select-dropdown.open'))) return;

                const sumTb = document.getElementById('rmpr_summary_tbody');
                const histTb = document.getElementById('rmpr_history_tbody');
                const activeTb = (sumTb && sumTb.getBoundingClientRect().height > 0) ? sumTb : histTb;
                if (!activeTb) return;

                const rows = Array.from(activeTb.querySelectorAll('tr')).filter(tr => tr.querySelectorAll('td').length > 1);
                if (!rows.length) return;

                e.preventDefault();
                e.stopPropagation();
                const curIdx = rows.findIndex(tr => tr.classList.contains('rmpr-row-selected'));
                let nextIdx = 0;
                if (e.key === 'ArrowDown') {
                    nextIdx = curIdx === -1 ? 0 : Math.min(curIdx + 1, rows.length - 1);
                } else {
                    nextIdx = curIdx === -1 ? rows.length - 1 : Math.max(curIdx - 1, 0);
                }

                rows.forEach(tr => tr.classList.remove('rmpr-row-selected'));
                const target = rows[nextIdx];
                if (target) {
                    target.classList.add('rmpr-row-selected');
                    target.focus({ preventScroll: true });
                    target.scrollIntoView({ block: 'nearest' });
                }
            }, true);
        }
    },

    enhanceAllSelects: function() {
        const root = document.getElementById('rmpr_root');
        if (!root) return;

        root.querySelectorAll('select.rmpr-select').forEach(selectEl => {
            if (selectEl.dataset.rmprEnhanced === '1') return;
            selectEl.dataset.rmprEnhanced = '1';

            const dd = document.createElement('div');
            dd.className = 'custom-select-dropdown';
            dd.dataset.selectId = selectEl.id;
            if (selectEl.style.width) dd.style.width = selectEl.style.width;
            else dd.style.width = '140px';

            const trigger = document.createElement('div');
            trigger.className = 'custom-select-trigger';
            trigger.tabIndex = 0;
            if (selectEl.style.fontWeight) trigger.style.fontWeight = selectEl.style.fontWeight;

            const textSpan = document.createElement('span');
            textSpan.className = 'custom-select-text';
            const arrow = document.createElement('i');
            arrow.className = 'fas fa-chevron-down custom-select-arrow';
            trigger.appendChild(textSpan);
            trigger.appendChild(arrow);

            const menu = document.createElement('div');
            menu.className = 'custom-select-menu';

            dd.appendChild(trigger);
            dd.appendChild(menu);

            selectEl.style.display = 'none';
            selectEl.parentNode.insertBefore(dd, selectEl.nextSibling);

            const rebuild = () => {
                menu.innerHTML = '';
                Array.from(selectEl.options).forEach(opt => {
                    const item = document.createElement('div');
                    item.className = 'custom-select-option';
                    item.dataset.value = opt.value;
                    item.textContent = opt.textContent;
                    menu.appendChild(item);
                });
                this.syncCustomSelect(dd, selectEl);
            };

            selectEl.addEventListener('change', () => this.syncCustomSelect(dd, selectEl));

            trigger.addEventListener('click', (e) => {
                e.stopPropagation();
                const wasOpen = dd.classList.contains('open');
                root.querySelectorAll('.custom-select-dropdown.open').forEach(o => o.classList.remove('open'));
                if (!wasOpen) dd.classList.add('open');
            });

            trigger.addEventListener('keydown', (e) => {
                const opts = Array.from(dd.querySelectorAll('.custom-select-option'));
                if (!opts.length) return;
                let idx = opts.findIndex(o => o.classList.contains('highlighted') || o.classList.contains('selected'));
                if (e.key === 'ArrowDown') {
                    e.preventDefault();
                    dd.classList.add('open');
                    idx = (idx + 1) % opts.length;
                    opts.forEach(o => o.classList.remove('highlighted'));
                    opts[idx].classList.add('highlighted');
                    opts[idx].scrollIntoView({ block: 'nearest' });
                } else if (e.key === 'ArrowUp') {
                    e.preventDefault();
                    dd.classList.add('open');
                    idx = idx <= 0 ? opts.length - 1 : idx - 1;
                    opts.forEach(o => o.classList.remove('highlighted'));
                    opts[idx].classList.add('highlighted');
                    opts[idx].scrollIntoView({ block: 'nearest' });
                } else if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    if (!dd.classList.contains('open')) {
                        dd.classList.add('open');
                    } else {
                        const targetOpt = opts[idx >= 0 ? idx : 0];
                        if (targetOpt) targetOpt.click();
                    }
                } else if (e.key === 'Escape') {
                    dd.classList.remove('open');
                }
            });

            menu.addEventListener('click', (e) => {
                const opt = e.target.closest('.custom-select-option');
                if (!opt) return;
                const val = opt.dataset.value !== undefined ? opt.dataset.value : '';
                selectEl.value = val;
                selectEl.dispatchEvent(new Event('change'));
                dd.classList.remove('open');
                this.syncCustomSelect(dd, selectEl);
            });

            rebuild();
        });
    },

    syncCustomSelect: function(dd, selectEl) {
        if (!dd || !selectEl) return;
        const textEl = dd.querySelector('.custom-select-text');
        const val = selectEl.value;
        const selectedOpt = selectEl.options[selectEl.selectedIndex];
        if (textEl) textEl.textContent = selectedOpt ? selectedOpt.textContent : '';
        dd.querySelectorAll('.custom-select-option').forEach(opt => {
            opt.classList.toggle('selected', String(opt.dataset.value ?? '') === String(val));
            opt.classList.remove('highlighted');
        });
    },

    syncAllCustomSelects: function() {
        const root = document.getElementById('rmpr_root');
        if (!root) return;
        root.querySelectorAll('.custom-select-dropdown').forEach(dd => {
            const selectEl = document.getElementById(dd.dataset.selectId);
            this.syncCustomSelect(dd, selectEl);
        });
    }
};

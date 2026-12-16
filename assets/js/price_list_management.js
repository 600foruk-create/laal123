/**
 * ADVANCED PRICE LIST MANAGEMENT & PRICE REVISION SYSTEM
 * Comprehensive ERP Pricing Engine with Multi-Tier Pricing (General, Brand, Customer),
 * Bulk Adjustments, Preserved Custom Differences, Live Preview & Audit Trail Rollback.
 */

window.PriceListManagementModule = {
    meta: {
        brands: [],
        categories: [],
        customers: [],
        items: [],
        next_revision_no: 'PR-00001',
        today: new Date().toISOString().split('T')[0]
    },
    activeTab: 'bulk_revision',
    previewData: null,
    debounceTimer: null,

    getCompanyId: function() {
        const session = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
        return session.company_id || 1;
    },

    init: async function() {
        console.log("PriceListManagementModule: Initializing...");
        this.enhanceAllSelects();
        await this.loadMeta();
        this.renderBrandAdjustmentGrid();
        this.resetRevisionForm();
        this.syncAllCustomSelects();
        this.loadGeneralPrices();
        this.loadBrandPricingStats();
    },

    // 1. Fetch Master Data
    loadMeta: async function() {
        try {
            const res = await fetch(`api/price_management.php?action=get_meta&company_id=${this.getCompanyId()}&_t=${Date.now()}`);
            const data = await res.json();
            if (data.status === 'success') {
                this.meta = data;

                // Populate Dropdowns
                this.populateSelect('plm_category', data.categories, 'id', 'name', 'All Categories');
                this.populateSelect('plm_gen_cat_filter', data.categories, 'id', 'name', 'All Categories');

                this.populateSelect('plm_brand', data.brands, 'id', 'name', 'All Brands');
                this.populateSelect('plm_gen_brand_filter', data.brands, 'id', 'name', 'All Brands');

                // Customer tab brand filter (Brand-wise by default, plus All Items option)
                const custBrandEl = document.getElementById('plm_cust_brand_filter');
                if (custBrandEl) {
                    const currentVal = custBrandEl.value;
                    let bHtml = '<option value="" selected>📁 All Brands (Brand-wise)</option>';
                    bHtml += '<option value="all_items">📄 All Items (Item-wise Details)</option>';
                    (data.brands || []).forEach(b => {
                        bHtml += `<option value="${b.id}">🏷️ ${b.name}</option>`;
                    });
                    custBrandEl.innerHTML = bHtml;
                    if (currentVal) custBrandEl.value = currentVal;
                }

                this.populateSelect('plm_modal_brand_select', data.brands, 'id', 'name', '-- Select Brand --');

                this.populateSelect('plm_item', data.items, 'id', 'name', 'All Items');
                this.populateSelect('plm_modal_item_select', data.items, 'id', 'name', '-- Select Item --');
                this.filterItemsDropdown();

                this.populateSelect('plm_customer', data.customers, 'id', 'name', 'All Customers');
                if (document.getElementById('plm_cust_list_filter')) {
                    this.populateSelect('plm_cust_list_filter', data.customers, 'id', 'name', 'All Customers with Custom Pricing');
                }
                if (document.getElementById('plm_modal_cust_select')) {
                    this.populateSelect('plm_modal_cust_select', data.customers, 'id', 'name', '-- Select Customer --');
                }

                // Print Dialog Dropdowns
                this.populateSelect('plm_print_brand_select', data.brands, 'id', 'name', 'All Brands');
                this.populateSelect('plm_print_cat_select', data.categories, 'id', 'name', 'All Categories');

                const revNoInp = document.getElementById('plm_rev_no');
                if (revNoInp) revNoInp.value = data.next_revision_no || 'PR-00001';

                const today = data.today || new Date().toISOString().split('T')[0];
                const revDate = document.getElementById('plm_rev_date');
                const effDate = document.getElementById('plm_eff_date');
                const printDateInp = document.getElementById('plm_print_date');
                if (revDate) revDate.value = today;
                if (effDate) effDate.value = today;
                if (printDateInp) printDateInp.value = today;
            }
        } catch (e) {
            console.error("PriceListManagementModule: Error loading meta:", e);
        }
    },

    populateSelect: function(selectId, items, valKey, labelKey, defaultText) {
        const el = document.getElementById(selectId);
        if (!el) return;
        let html = defaultText ? `<option value="">${defaultText}</option>` : '';
        if (Array.isArray(items)) {
            items.forEach(it => {
                const codePrefix = it.code ? `[${it.code}] ` : '';
                html += `<option value="${it[valKey]}">${codePrefix}${it[labelKey]}</option>`;
            });
        }
        el.innerHTML = html;
    },

    // 2. Render Bulk Brand-wise Adjustments Table
    renderBrandAdjustmentGrid: function() {
        const tbody = document.getElementById('plm_brand_tbody');
        if (!tbody) return;
        
        const method = document.querySelector('input[name="plm_method"]:checked')?.value || 'Fixed';
        const methodLabel = method === 'Percentage' ? 'Percentage (%)' : 'Fixed Amount';
        const val = parseFloat(document.getElementById('plm_adj_value')?.value || 0).toFixed(2);

        let html = '';
        (this.meta.brands || []).forEach((b, idx) => {
            html += `
                <tr data-brand-id="${b.id}">
                    <td class="plm-brand-seq" style="text-align:center; color:#64748b;">${idx + 1}</td>
                    <td style="text-align:center;">
                        <input type="checkbox" class="plm-brand-check" onchange="window.PriceListManagementModule.onBrandCheckChange()">
                    </td>
                    <td style="font-weight:700; color:#1e293b;">${b.name}</td>
                    <td>
                        <span class="plm-brand-method-display" style="padding:2px 6px; font-size:11px; background:#f1f5f9; color:#475569; border-radius:3px; display:inline-block; font-weight:600;">${methodLabel}</span>
                    </td>
                    <td>
                        <input type="number" step="0.01" class="plm-input num-cell plm-brand-val" style="padding:2px 4px; font-size:11px; font-weight:700; background:#f8fafc; color:#334155; cursor:not-allowed;" value="${val}" readonly tabindex="-1">
                    </td>
                </tr>
            `;
        });

        if (html === '') {
            html = `<tr><td colspan="5" style="text-align:center; padding:15px; color:#94a3b8;">No brands configured in inventory</td></tr>`;
        }
        tbody.innerHTML = html;
        this.filterBrandAdjustmentGrid();
    },

    filterBrandAdjustmentGrid: function() {
        const catId = document.getElementById('plm_category')?.value || '';
        const brandId = document.getElementById('plm_brand')?.value || '';
        const rows = document.querySelectorAll('#plm_brand_tbody tr[data-brand-id]');

        let allowedBrandIds = null;
        if (brandId) {
            allowedBrandIds = new Set([String(brandId)]);
        } else if (catId) {
            allowedBrandIds = new Set();
            (this.meta.items || []).forEach(it => {
                if (String(it.category_id || '') === String(catId) && it.brand_id) {
                    allowedBrandIds.add(String(it.brand_id));
                }
            });
        }

        let seq = 1;
        rows.forEach(r => {
            const bId = String(r.dataset.brandId || '');
            const cb = r.querySelector('.plm-brand-check');
            const isVisible = !allowedBrandIds || allowedBrandIds.has(bId);
            r.style.display = isVisible ? '' : 'none';
            if (!isVisible) {
                if (cb) cb.checked = false;
            } else {
                const seqEl = r.querySelector('.plm-brand-seq');
                if (seqEl) seqEl.textContent = seq++;
                if (brandId && cb) {
                    cb.checked = true;
                }
            }
        });

        const checkAll = document.getElementById('plm_brand_check_all');
        if (checkAll) {
            const visCbs = Array.from(rows).filter(r => r.style.display !== 'none').map(r => r.querySelector('.plm-brand-check')).filter(Boolean);
            checkAll.checked = visCbs.length > 0 && visCbs.every(cb => cb.checked);
        }

        this.syncBrandTableDisplay();
    },

    syncBrandTableDisplay: function() {
        const method = document.querySelector('input[name="plm_method"]:checked')?.value || 'Fixed';
        const methodLabel = method === 'Percentage' ? 'Percentage (%)' : 'Fixed Amount';
        const val = parseFloat(document.getElementById('plm_adj_value')?.value || 0).toFixed(2);
        const brandId = document.getElementById('plm_brand')?.value || '';

        const rows = Array.from(document.querySelectorAll('#plm_brand_tbody tr[data-brand-id]'));
        const anyChecked = rows.some(r => r.style.display !== 'none' && r.querySelector('.plm-brand-check')?.checked);

        rows.forEach(r => {
            const mEl = r.querySelector('.plm-brand-method-display');
            const vEl = r.querySelector('.plm-brand-val');
            const isChecked = !!r.querySelector('.plm-brand-check')?.checked;
            const applyRate = isChecked || (!anyChecked && !brandId);
            if (mEl) mEl.innerText = methodLabel;
            if (vEl) {
                vEl.value = applyRate ? val : '0.00';
                vEl.style.color = applyRate ? '#0f172a' : '#94a3b8';
            }
        });
    },

    onBrandCheckChange: function() {
        const rows = Array.from(document.querySelectorAll('#plm_brand_tbody tr[data-brand-id]'));
        const visCbs = rows.filter(r => r.style.display !== 'none').map(r => r.querySelector('.plm-brand-check')).filter(Boolean);
        const checkAll = document.getElementById('plm_brand_check_all');
        if (checkAll) {
            checkAll.checked = visCbs.length > 0 && visCbs.every(cb => cb.checked);
        }
        this.syncBrandTableDisplay();
        this.filterItemsDropdown();
    },

    onCategoryOrBrandChange: function() {
        const brandId = document.getElementById('plm_brand')?.value || '';
        if (!brandId) {
            // Clear stale single-brand auto-check when returning to All Brands
            document.querySelectorAll('#plm_brand_tbody .plm-brand-check').forEach(cb => { cb.checked = false; });
        }
        this.filterBrandAdjustmentGrid();
        this.filterItemsDropdown();
    },

    filterItemsDropdown: function() {
        const catId = document.getElementById('plm_category')?.value || '';
        const brandId = document.getElementById('plm_brand')?.value || '';
        const itemSelect = document.getElementById('plm_item');
        if (!itemSelect) return;

        // Check if specific brands are checked in the table
        const checkedBrandIds = [];
        const rows = document.querySelectorAll('#plm_brand_tbody tr');
        rows.forEach(r => {
            const cb = r.querySelector('.plm-brand-check');
            if (cb && cb.checked && r.dataset.brandId) {
                checkedBrandIds.push(String(r.dataset.brandId));
            }
        });

        const currentVal = itemSelect.value;
        let filteredItems = this.meta.items || [];

        // 1. Filter by Category if chosen
        if (catId) {
            filteredItems = filteredItems.filter(it => String(it.category_id || '') === String(catId));
        }

        // 2. Filter by Brand: Dropdown takes precedence, otherwise checked brands in table
        if (brandId) {
            filteredItems = filteredItems.filter(it => String(it.brand_id || '') === String(brandId));
        } else if (checkedBrandIds.length > 0) {
            filteredItems = filteredItems.filter(it => checkedBrandIds.includes(String(it.brand_id || '')));
        }

        let html = `<option value="">All Items (${filteredItems.length} Items)</option>`;
        filteredItems.forEach(it => {
            const codePrefix = it.code ? `[${it.code}] ` : '';
            html += `<option value="${it.id}">${codePrefix}${it.name}</option>`;
        });
        itemSelect.innerHTML = html;

        if (currentVal && filteredItems.some(it => String(it.id) === String(currentVal))) {
            itemSelect.value = currentVal;
        } else {
            itemSelect.value = '';
        }
    },

    toggleAllBrands: function(masterCheckbox) {
        const rows = document.querySelectorAll('#plm_brand_tbody tr[data-brand-id]');
        rows.forEach(r => {
            const cb = r.querySelector('.plm-brand-check');
            if (!cb) return;
            cb.checked = (r.style.display !== 'none') ? masterCheckbox.checked : false;
        });
        this.syncBrandTableDisplay();
        this.filterItemsDropdown();
    },

    // 3. Tab Switching
    switchTab: function(tabKey) {
        this.activeTab = tabKey;
        const tabs = ['general', 'customer', 'bulk_revision', 'brand', 'history'];
        tabs.forEach(t => {
            const pane = document.getElementById(`plm_pane_${t}`);
            if (pane) {
                if (t === tabKey) pane.classList.add('active');
                else pane.classList.remove('active');
            }
        });

        // Tab button active styling
        const btns = document.querySelectorAll('.plm-tab-btn');
        btns.forEach(btn => {
            if (btn.innerText.toLowerCase().includes(tabKey.replace('_', ' ')) || 
               (tabKey === 'bulk_revision' && (btn.innerText.includes('Bulk') || btn.innerText.includes('Revision'))) ||
               (tabKey === 'general' && btn.innerText.includes('General')) ||
               (tabKey === 'customer' && btn.innerText.includes('Customer')) ||
               (tabKey === 'brand' && btn.innerText.includes('Brand')) ||
               (tabKey === 'history' && btn.innerText.includes('History'))) {
                btn.classList.add('active');
            } else {
                btn.classList.remove('active');
            }
        });

        // Lazy load tab data
        if (tabKey === 'general') this.loadGeneralPrices();
        if (tabKey === 'customer') this.loadCustomerPrices();
        if (tabKey === 'brand') this.loadBrandPricingStats();
        if (tabKey === 'history') this.loadHistory();
    },

    onApplyToChange: function() {
        const applyTo = document.getElementById('plm_apply_to').value;
        const custRow = document.getElementById('plm_cust_row');
        if (custRow) {
            if (applyTo === 'Selected Customers') {
                custRow.style.display = 'grid';
                document.getElementById('plm_customer')?.focus();
            } else {
                custRow.style.display = 'none';
                const custEl = document.getElementById('plm_customer');
                if (custEl) custEl.value = '';
            }
        }
    },

    triggerAutoPreview: function() {
        clearTimeout(this.debounceTimer);
        this.debounceTimer = setTimeout(() => {
            this.calculatePreview();
        }, 300);
    },

    // 4. Calculate Price Update Preview
    calculatePreview: async function() {
        const adjType = document.getElementById('plm_adj_type')?.value || 'Increase';
        const priceTier = document.getElementById('plm_rev_tier')?.value || 'General';
        const applyTo = document.getElementById('plm_apply_to')?.value || 'All Customers';
        const catId = document.getElementById('plm_category')?.value || null;
        const brandId = document.getElementById('plm_brand')?.value || null;
        const itemId = document.getElementById('plm_item')?.value || null;
        const custId = document.getElementById('plm_customer')?.value || null;
        const method = document.querySelector('input[name="plm_method"]:checked')?.value || 'Fixed';
        const adjValue = parseFloat(document.getElementById('plm_adj_value')?.value || 0);

        // Collect brand adjustments (brands checked use the revision setup method & value)
        const brandAdjustments = [];
        const rows = document.querySelectorAll('#plm_brand_tbody tr');
        rows.forEach(r => {
            const bId = r.dataset.brandId;
            const cb = r.querySelector('.plm-brand-check');
            if (bId && cb && cb.checked) {
                brandAdjustments.push({ brand_id: bId, method: method, value: adjValue, enabled: true });
            }
        });

        const payload = {
            company_id: this.getCompanyId(),
            adjustment_type: adjType,
            apply_to: applyTo,
            price_tier: priceTier,
            category_id: catId,
            brand_id: brandId,
            item_id: itemId,
            customer_id: custId,
            adjustment_method: method,
            adjustment_value: adjValue,
            brand_adjustments: brandAdjustments
        };

        const tbody = document.getElementById('plm_preview_tbody');
        if (tbody && !this.previewData) {
            tbody.innerHTML = `<tr><td colspan="10" style="text-align:center; padding:25px; color:#94a3b8;"><i class="fas fa-spinner fa-spin mr-1"></i> Calculating price revision preview...</td></tr>`;
        }

        try {
            const res = await fetch(`api/price_management.php?action=calculate_preview&company_id=${this.getCompanyId()}`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });
            const data = await res.json();

            if (data.status === 'success') {
                this.previewData = data;
                this.renderPreview(data);
            } else {
                if (tbody) tbody.innerHTML = `<tr><td colspan="10" style="text-align:center; padding:20px; color:#ef4444;">${data.message || 'Error generating preview'}</td></tr>`;
            }
        } catch (e) {
            console.error("PriceListManagementModule: Preview error:", e);
        }
    },

    // 5. Render Preview Table & KPI Stat Boxes
    renderPreview: function(data) {
        const sum = data.summary || {};
        const items = data.preview_rows || [];
        const sampleCusts = data.sample_customers || [];

        // Update KPIs
        const kpiItems = document.getElementById('plm_kpi_items');
        const kpiCusts = document.getElementById('plm_kpi_customers');
        const kpiRs = document.getElementById('plm_kpi_avg_rs');
        const kpiPct = document.getElementById('plm_kpi_avg_pct');

        if (kpiItems) kpiItems.innerText = (sum.total_items || items.length).toLocaleString();
        if (kpiCusts) kpiCusts.innerText = (sum.total_customers || 1).toLocaleString();
        if (kpiRs) kpiRs.innerText = `Rs. ${(sum.avg_increase_rs || 0).toFixed(2)}`;
        if (kpiPct) kpiPct.innerText = `${(sum.avg_increase_pct || 0).toFixed(2)} %`;

        // Update Dynamic Header Columns
        const tierLabel = sum.price_tier || data.price_tier || 'General';
        const isAllTiers = (tierLabel === 'All');
        const thead = document.getElementById('plm_preview_thead');
        let headerHtml = `
            <tr>
                <th style="width: 32px; text-align: center;">#</th>
                <th style="width: 110px;">Brand</th>
                <th>Item Name</th>
        `;
        if (isAllTiers) {
            headerHtml += `
                <th class="num-cell" style="width: 135px;">General<br><span style="font-size:9.5px; opacity:0.85; font-weight:normal;">(Old &rarr; New)</span></th>
                <th class="num-cell" style="width: 135px;">Retailer<br><span style="font-size:9.5px; opacity:0.85; font-weight:normal;">(Old &rarr; New)</span></th>
                <th class="num-cell" style="width: 145px; background:#15803d; border-right:2px solid #ffffff;">Dealer / Wholesaler<br><span style="font-size:9.5px; opacity:0.9; font-weight:normal;">(Old &rarr; New)</span></th>
            `;
        } else {
            headerHtml += `
                <th class="num-cell" style="width: 115px;">${tierLabel} Rate (Old)</th>
                <th class="num-cell" style="width: 125px; background:#15803d; border-right:2px solid #ffffff;">${tierLabel} Rate (New)</th>
            `;
        }

        if (sampleCusts.length > 0) {
            sampleCusts.forEach(c => {
                headerHtml += `<th class="num-cell" style="width: 140px; background:#1e3a5f;">${c.name}<br><span style="font-size:9.5px; opacity:0.85; font-weight:normal;">(Old &rarr; New)</span></th>`;
            });
        } else {
            headerHtml += `<th class="num-cell" style="width: 140px;">Customer Custom Rates</th>`;
        }
        headerHtml += `</tr>`;
        thead.innerHTML = headerHtml;

        // Render Table Body Rows
        const tbody = document.getElementById('plm_preview_tbody');
        const baseCols = isAllTiers ? 6 : 5;
        if (items.length === 0) {
            tbody.innerHTML = `<tr><td colspan="${baseCols + Math.max(1, sampleCusts.length)}" style="text-align:center; padding:30px; color:#64748b;">No items match selected filters.</td></tr>`;
            return;
        }

        const fmtTierPair = (oldV, newV) => `${parseFloat(oldV || 0).toFixed(2)} &rarr; <b style="color:#15803d;">${parseFloat(newV || 0).toFixed(2)}</b>`;
        let bodyHtml = '';
        items.forEach((row, i) => {
            bodyHtml += `
                <tr>
                    <td style="text-align:center; color:#64748b;">${row.seq || (i + 1)}</td>
                    <td style="font-weight:700; color:#1e293b;">${row.brand_name || '-'}</td>
                    <td><b>${row.item_name}</b> <span style="color:#64748b; font-size:10px;">(${row.item_code})</span></td>
            `;
            if (isAllTiers) {
                bodyHtml += `
                    <td class="num-cell" style="font-size:11px;">${fmtTierPair(row.old_general_rate, row.new_general_rate)}</td>
                    <td class="num-cell" style="font-size:11px;">${fmtTierPair(row.old_retailer_rate, row.new_retailer_rate)}</td>
                    <td class="plm-highlight-cell" style="font-size:11px;">${fmtTierPair(row.old_dealer_rate, row.new_dealer_rate)}</td>
                `;
            } else {
                bodyHtml += `
                    <td class="num-cell">${row.old_general_rate.toFixed(2)}</td>
                    <td class="plm-highlight-cell">${row.new_general_rate.toFixed(2)}</td>
                `;
            }

            if (Array.isArray(row.customer_previews) && row.customer_previews.length > 0) {
                row.customer_previews.forEach(cp => {
                    bodyHtml += `<td class="num-cell" style="font-size:11px; font-weight:600; color:#0f172a;">${cp.display}</td>`;
                });
            } else if (sampleCusts.length > 0) {
                sampleCusts.forEach(() => {
                    bodyHtml += `<td class="num-cell" style="color:#94a3b8;">-</td>`;
                });
            } else {
                bodyHtml += `<td class="num-cell" style="color:#94a3b8;">No custom customers</td>`;
            }

            bodyHtml += `</tr>`;
        });
        tbody.innerHTML = bodyHtml;

        // Update Footer summary message
        const footerSum = document.getElementById('plm_footer_summary');
        if (footerSum) {
            const adjWord = sum.adjustment_type === 'Decrease' ? 'decrease' : 'increase';
            const valWord = sum.adjustment_method === 'Percentage' ? `${sum.adjustment_value}%` : `Rs. ${sum.adjustment_value.toFixed(2)}`;
            const targetDesc = isAllTiers ? 'All 3 Price Lists (General + Retailer + Dealer / Wholesaler)' : `${tierLabel} rates`;
            footerSum.innerHTML = `<b>Result:</b> ${sum.total_items || items.length} item prices will be updated across ${targetDesc} (${sum.total_customers || 1} customers affected). Rate will ${adjWord} by ${valWord} (as per selected criteria).`;
        }
    },

    // 6. Apply Revision (Commit to Database)
    applyRevision: async function() {
        const revNo = document.getElementById('plm_rev_no')?.value.trim();
        const revDate = document.getElementById('plm_rev_date')?.value;
        const effDate = document.getElementById('plm_eff_date')?.value;
        const adjType = document.getElementById('plm_adj_type')?.value || 'Increase';
        const priceTier = document.getElementById('plm_rev_tier')?.value || 'General';
        const applyTo = document.getElementById('plm_apply_to')?.value || 'All Customers';
        const catId = document.getElementById('plm_category')?.value || null;
        const brandId = document.getElementById('plm_brand')?.value || null;
        const itemId = document.getElementById('plm_item')?.value || null;
        const custId = document.getElementById('plm_customer')?.value || null;
        const method = document.querySelector('input[name="plm_method"]:checked')?.value || 'Fixed';
        const adjValue = parseFloat(document.getElementById('plm_adj_value')?.value || 0);
        const remarks = document.getElementById('plm_remarks')?.value.trim();

        if (!revNo) {
            alert("Please provide a Revision Number.");
            return;
        }

        // Collect brand adjustments (brands checked use the revision setup method & value)
        const brandAdjustments = [];
        const rows = document.querySelectorAll('#plm_brand_tbody tr');
        rows.forEach(r => {
            const bId = r.dataset.brandId;
            const cb = r.querySelector('.plm-brand-check');
            if (bId && cb && cb.checked) {
                brandAdjustments.push({ brand_id: bId, method: method, value: adjValue, enabled: true });
            }
        });

        const tierDisplay = priceTier === 'All' ? 'All Price Lists (General + Retailer + Dealer / Wholesaler)' : priceTier;
        const confirmMsg = `Apply Price Revision "${revNo}"?\n` +
                           `• Price Tier: ${tierDisplay} | Target: ${applyTo}\n` +
                           `• Type: ${adjType} | Method: ${method} (${adjValue}) | Effective: ${effDate}`;
        const adminPassword = typeof window.requestERPAdminPassword === 'function'
            ? await window.requestERPAdminPassword(confirmMsg)
            : prompt(`${confirmMsg}\n\nEnter Admin Password to confirm:`);
        if (!adminPassword) return;

        const payload = {
            company_id: this.getCompanyId(),
            admin_password: adminPassword,
            revision_no: revNo,
            revision_date: revDate,
            effective_date: effDate,
            adjustment_type: adjType,
            apply_to: applyTo,
            price_tier: priceTier,
            category_id: catId,
            brand_id: brandId,
            item_id: itemId,
            customer_id: custId,
            adjustment_method: method,
            adjustment_value: adjValue,
            brand_adjustments: brandAdjustments,
            remarks: remarks
        };

        try {
            const res = await fetch(`api/price_management.php?action=apply_revision&company_id=${this.getCompanyId()}`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });
            const data = await res.json();

            if (data.status === 'success') {
                alert(`✓ SUCCESS:\n\n${data.message}`);
                await this.loadMeta();
                this.resetRevisionForm();
                this.loadGeneralPrices();
                this.loadHistory();
            } else {
                alert(`✕ ERROR:\n\n${data.message || 'Failed to apply price revision'}`);
            }
        } catch (e) {
            console.error("PriceListManagementModule: Apply revision error:", e);
            alert("Server connection error while applying revision.");
        }
    },

    // 7. Reset / New Revision
    initNewRevision: async function() {
        await this.loadMeta();
        this.resetRevisionForm();
        this.switchTab('bulk_revision');
    },

    resetRevisionForm: function() {
        const today = new Date().toISOString().split('T')[0];
        const revDate = document.getElementById('plm_rev_date');
        const effDate = document.getElementById('plm_eff_date');
        if (revDate) revDate.value = today;
        if (effDate) effDate.value = today;

        const revTier = document.getElementById('plm_rev_tier');
        if (revTier) revTier.value = 'General';

        const adjType = document.getElementById('plm_adj_type');
        if (adjType) adjType.value = 'Increase';

        const applyTo = document.getElementById('plm_apply_to');
        if (applyTo) applyTo.value = 'All Customers';

        const cat = document.getElementById('plm_category');
        if (cat) cat.value = '';

        const brand = document.getElementById('plm_brand');
        if (brand) brand.value = '';

        const itm = document.getElementById('plm_item');
        if (itm) itm.value = '';

        const cust = document.getElementById('plm_customer');
        if (cust) cust.value = '';

        const fixedRadio = document.querySelector('input[name="plm_method"][value="Fixed"]');
        if (fixedRadio) fixedRadio.checked = true;

        const adjVal = document.getElementById('plm_adj_value');
        if (adjVal) adjVal.value = '0';

        const rem = document.getElementById('plm_remarks');
        if (rem) rem.value = '';

        // Uncheck all brands
        const checkboxes = document.querySelectorAll('.plm-brand-check');
        checkboxes.forEach(cb => cb.checked = false);
        const checkAll = document.getElementById('plm_brand_check_all');
        if (checkAll) checkAll.checked = false;

        this.onApplyToChange();
        this.filterBrandAdjustmentGrid();
        this.filterItemsDropdown();

        // Reset KPIs
        const kpiItems = document.getElementById('plm_kpi_items');
        const kpiCusts = document.getElementById('plm_kpi_customers');
        const kpiRs = document.getElementById('plm_kpi_avg_rs');
        const kpiPct = document.getElementById('plm_kpi_avg_pct');
        if (kpiItems) kpiItems.innerText = '0';
        if (kpiCusts) kpiCusts.innerText = '0';
        if (kpiRs) kpiRs.innerText = 'Rs. 0.00';
        if (kpiPct) kpiPct.innerText = '0.00 %';

        // Reset Preview table
        this.previewData = null;
        const thead = document.getElementById('plm_preview_thead');
        if (thead) {
            thead.innerHTML = `
                <tr>
                    <th style="width: 32px; text-align: center;">#</th>
                    <th style="width: 110px;">Brand</th>
                    <th>Item Name</th>
                    <th class="num-cell" style="width: 110px;">General Rate (Old)</th>
                    <th class="num-cell" style="width: 120px; background:#15803d; border-right:2px solid #ffffff;">General Rate (New)</th>
                    <th class="num-cell" style="width: 140px;">Customer Custom Rates</th>
                </tr>
            `;
        }
        const tbody = document.getElementById('plm_preview_tbody');
        if (tbody) {
            tbody.innerHTML = `<tr><td colspan="10" style="text-align:center; padding:30px; color:#64748b;"><i class="fas fa-info-circle mr-1"></i> Select criteria and click 'Preview Price Update' to preview changes before applying.</td></tr>`;
        }
        const footerSum = document.getElementById('plm_footer_summary');
        if (footerSum) {
            footerSum.innerHTML = `<b>Status:</b> Ready. Click 'Preview Price Update' to calculate affected items.`;
        }
    },

    // 8. Tab 1: General / Multi-Tier Price List (With Manual Rate Editing for Purchase & Selling)
    loadGeneralPrices: async function() {
        const tier = document.getElementById('plm_gen_tier_filter')?.value || 'General';
        const catId = document.getElementById('plm_gen_cat_filter')?.value || '';
        const brandId = document.getElementById('plm_gen_brand_filter')?.value || '';
        const search = document.getElementById('plm_gen_search')?.value.trim() || '';

        const colHdr = document.getElementById('plm_gen_rate_col_hdr');
        if (colHdr) colHdr.innerText = `Selling Rate (${tier} Rs)`;

        const tbody = document.getElementById('plm_gen_tbody');
        if (!tbody) return;

        try {
            const url = `api/price_management.php?action=get_general_price_list&company_id=${this.getCompanyId()}&tier=${encodeURIComponent(tier)}&category_id=${catId}&brand_id=${brandId}&search=${encodeURIComponent(search)}`;
            const res = await fetch(url);
            const data = await res.json();

            if (data.status === 'success') {
                const countEl = document.getElementById('plm_gen_count');
                if (countEl) countEl.innerText = data.count || data.items.length;

                let html = '';
                (data.items || []).forEach((item, idx) => {
                    const pur = parseFloat(item.purchase_price || 0);
                    const sel = parseFloat(item.selling_price || 0);
                    const isFallback = (tier !== 'General' && !parseInt(item.has_tier_override || 0, 10));
                    const discPct = parseFloat(item.discount_pct || 0);
                    const selTitle = tier === 'General'
                        ? 'Type Selling Rate (General) and press Enter or click Save'
                        : (isFallback ? `${tier} rate not set yet (showing General Rs. ${parseFloat(item.general_price || 0).toFixed(2)}). Edit & Save to set ${tier} rate.` : `Custom ${tier} rate (General: Rs. ${parseFloat(item.general_price || 0).toFixed(2)})`);
                    html += `
                        <tr data-item-id="${item.id}" id="plm_gen_row_${item.id}">
                            <td style="text-align:center; color:#64748b;">${idx + 1}</td>
                            <td style="font-weight:700; color:#1e293b;">${item.code}</td>
                            <td style="font-weight:600;">${item.name}</td>
                            <td>${item.brand_name || '-'}</td>
                            <td>${item.category_name || '-'}</td>
                            <td style="text-align:center; color:#64748b;">${item.unit || 'Pcs'}</td>
                            <td class="num-cell">
                                <input type="number" step="0.01" class="plm-input num-cell plm-gen-pur" 
                                    style="width:115px; padding:3px 6px; font-weight:700; color:#1e293b;" 
                                    value="${pur.toFixed(2)}" 
                                    data-orig="${pur.toFixed(2)}"
                                    title="Type Purchase Rate and press Enter or click Save"
                                    onkeydown="if(event.key==='Enter') window.PriceListManagementModule.saveSingleItemRate(${item.id}, this)">
                            </td>
                            <td class="num-cell" style="background:${isFallback ? '#fffbeb' : '#f0fdf4'};">
                                <input type="number" step="0.01" class="plm-input num-cell plm-gen-sel" 
                                    style="width:125px; padding:3px 6px; font-weight:800; color:${isFallback ? '#b45309' : '#15803d'}; border-color:${isFallback ? '#fcd34d' : '#86efac'}; background:${isFallback ? '#fffbeb' : '#f0fdf4'};" 
                                    value="${sel.toFixed(2)}" 
                                    data-orig="${sel.toFixed(2)}"
                                    title="${selTitle}"
                                    onkeydown="if(event.key==='Enter') window.PriceListManagementModule.saveSingleItemRate(${item.id}, this)">
                            </td>
                            <td class="num-cell" style="background:#f0f9ff;">
                                <input type="number" step="0.01" min="0" max="100" class="plm-input num-cell plm-gen-disc" 
                                    style="width:80px; padding:3px 6px; font-weight:700; color:#0369a1; border-color:#7dd3fc; background:#f0f9ff;" 
                                    value="${discPct.toFixed(2)}" 
                                    data-orig="${discPct.toFixed(2)}"
                                    title="Default Discount % for ${tier} Price List (auto-fills in Sale Invoice)"
                                    onkeydown="if(event.key==='Enter') window.PriceListManagementModule.saveSingleItemRate(${item.id}, this)">
                            </td>
                            <td style="text-align:center; white-space:nowrap;">
                                <button class="plm-btn plm-btn-success" style="padding:2px 8px; font-size:10.5px; height:24px;" 
                                    onclick="window.PriceListManagementModule.saveSingleItemRate(${item.id}, this)">
                                    <i class="fas fa-save mr-1"></i> Save
                                </button>
                            </td>
                        </tr>
                    `;
                });

                if (html === '') {
                    html = `<tr><td colspan="10" style="text-align:center; padding:25px; color:#94a3b8;">No items found matching filter criteria</td></tr>`;
                }
                tbody.innerHTML = html;
            }
        } catch (e) {
            console.error("PriceListManagementModule: Error loading general prices:", e);
        }
    },

    applyBulkDiscountToVisible: function() {
        const val = parseFloat(document.getElementById('plm_gen_bulk_disc')?.value || 0);
        if (isNaN(val) || val < 0 || val > 100) {
            alert('Valid Disc % (0 - 100) darj karein.');
            return;
        }
        const inputs = document.querySelectorAll('#plm_gen_tbody .plm-gen-disc');
        if (!inputs.length) {
            alert('Table mein koi items mojood nahi.');
            return;
        }
        inputs.forEach(inp => { inp.value = val.toFixed(2); });
    },

    // Save Single Item Purchase & Selling Rates
    saveSingleItemRate: async function(itemId, triggerEl) {
        const row = document.getElementById(`plm_gen_row_${itemId}`);
        if (!row) return;

        const purInp = row.querySelector('.plm-gen-pur');
        const selInp = row.querySelector('.plm-gen-sel');
        const discInp = row.querySelector('.plm-gen-disc');
        const purVal = parseFloat(purInp?.value || 0);
        const selVal = parseFloat(selInp?.value || 0);
        const discVal = Math.max(0, Math.min(100, parseFloat(discInp?.value || 0)));

        const tier = document.getElementById('plm_gen_tier_filter')?.value || 'General';
        const adminPassword = typeof window.requestERPAdminPassword === 'function'
            ? await window.requestERPAdminPassword(`Updating ${tier} rate (Purchase: Rs. ${purVal.toFixed(2)}, Selling: Rs. ${selVal.toFixed(2)}, Disc: ${discVal.toFixed(2)}%)`)
            : prompt(`Enter Admin Password to save ${tier} rate:`);
        if (!adminPassword) return;

        const btn = row.querySelector('button');
        const originalBtnHtml = btn ? btn.innerHTML : '';
        if (btn) btn.innerHTML = `<i class="fas fa-spinner fa-spin"></i> Saving...`;

        try {
            const res = await fetch(`api/price_management.php?action=save_item_rates&company_id=${this.getCompanyId()}`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    tier: tier,
                    admin_password: adminPassword,
                    item_id: itemId,
                    purchase_price: purVal,
                    selling_price: selVal,
                    discount_pct: discVal
                })
            });
            const data = await res.json();

            if (data.status === 'success') {
                if (purInp) purInp.dataset.orig = purVal.toFixed(2);
                if (discInp) discInp.dataset.orig = discVal.toFixed(2);
                if (selInp) {
                    selInp.dataset.orig = selVal.toFixed(2);
                    selInp.style.background = '#f0fdf4';
                    selInp.style.color = '#15803d';
                    selInp.style.borderColor = '#86efac';
                    if (selInp.parentElement) selInp.parentElement.style.background = '#f0fdf4';
                }

                if (btn) {
                    btn.innerHTML = `<i class="fas fa-check"></i> Saved!`;
                    btn.style.background = '#15803d';
                    setTimeout(() => {
                        btn.innerHTML = originalBtnHtml;
                        btn.style.background = '';
                    }, 1500);
                }

                // Update in memory meta items only when editing General tier
                if (tier === 'General') {
                    const itm = (this.meta.items || []).find(i => String(i.id) === String(itemId));
                    if (itm) itm.selling_price = selVal;
                }

                // Re-trigger preview in background
                this.triggerAutoPreview();
            } else {
                alert("✕ Error: " + (data.message || 'Failed to save rate'));
                if (btn) btn.innerHTML = originalBtnHtml;
            }
        } catch (e) {
            console.error("Save single item rate error:", e);
            alert("Network error saving rates.");
            if (btn) btn.innerHTML = originalBtnHtml;
        }
    },

    // Save All Changed Item Rates in Bulk
    saveAllItemRates: async function() {
        const rows = document.querySelectorAll('#plm_gen_tbody tr[data-item-id]');
        const itemsToUpdate = [];

        rows.forEach(r => {
            const itemId = r.dataset.itemId;
            const purInp = r.querySelector('.plm-gen-pur');
            const selInp = r.querySelector('.plm-gen-sel');
            const discInp = r.querySelector('.plm-gen-disc');
            const purVal = parseFloat(purInp?.value || 0);
            const selVal = parseFloat(selInp?.value || 0);
            const discVal = Math.max(0, Math.min(100, parseFloat(discInp?.value || 0)));
            const origPur = parseFloat(purInp?.dataset.orig || 0);
            const origSel = parseFloat(selInp?.dataset.orig || 0);
            const origDisc = parseFloat(discInp?.dataset.orig || 0);

            // If changed or updating all
            if (purVal !== origPur || selVal !== origSel || discVal !== origDisc) {
                itemsToUpdate.push({
                    item_id: itemId,
                    purchase_price: purVal,
                    selling_price: selVal,
                    discount_pct: discVal
                });
            }
        });

        if (itemsToUpdate.length === 0) {
            alert("No rate changes detected. Edit Purchase or Selling Rate in the table first.");
            return;
        }

        const tier = document.getElementById('plm_gen_tier_filter')?.value || 'General';
        const adminPassword = typeof window.requestERPAdminPassword === 'function'
            ? await window.requestERPAdminPassword(`Saving ${itemsToUpdate.length} modified item rate(s) under ${tier} Price List.`)
            : prompt(`Enter Admin Password to save ${itemsToUpdate.length} ${tier} rate(s):`);
        if (!adminPassword) return;

        try {
            const res = await fetch(`api/price_management.php?action=save_item_rates&company_id=${this.getCompanyId()}`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ tier: tier, admin_password: adminPassword, items: itemsToUpdate })
            });
            const data = await res.json();

            if (data.status === 'success') {
                alert(`✓ SUCCESS:

${data.message}`);
                await this.loadMeta();
                this.loadGeneralPrices();
                this.calculatePreview();
            } else {
                alert("✕ Error: " + (data.message || 'Failed to save item rates'));
            }
        } catch (e) {
            console.error("Save all rates error:", e);
            alert("Network error saving all item rates.");
        }
    },

    // 9. Tab 2: Customer Price List & Searchable Dropdowns
    modalBrandList: [],

    _getCustSearchEls: function(target) {
        const map = {
            filter: { input: 'plm_cust_search_input', hidden: 'plm_cust_list_filter', dd: 'plm_cust_search_dropdown', clear: 'plm_cust_clear_btn' },
            modal:  { input: 'plm_modal_cust_search',  hidden: 'plm_modal_cust_select',  dd: 'plm_modal_cust_dropdown',  clear: null },
            print:  { input: 'plm_print_cust_search',  hidden: 'plm_print_cust_select',  dd: 'plm_print_cust_dropdown',  clear: 'plm_print_cust_clear_btn' }
        };
        const cfg = map[target] || map.modal;
        return {
            input: document.getElementById(cfg.input),
            hidden: document.getElementById(cfg.hidden),
            dd: document.getElementById(cfg.dd),
            clearBtn: cfg.clear ? document.getElementById(cfg.clear) : null
        };
    },

    openCustomerSearchDropdown: async function(target) {
        if (!this.meta || !this.meta.customers || this.meta.customers.length === 0) {
            await this.loadMeta();
        }
        this.filterCustomerSearch(target);
        const { dd } = this._getCustSearchEls(target);
        if (dd) dd.style.display = 'block';
    },

    filterCustomerSearch: function(target) {
        const isFilter = (target === 'filter');
        const { input, dd } = this._getCustSearchEls(target);
        if (!input || !dd) return;

        const val = input.value.toLowerCase().trim();
        const customers = this.meta?.customers || [];

        let filtered = customers;
        if (val && !val.startsWith('🔍') && !val.startsWith('★')) {
            filtered = customers.filter(c => {
                const name = (c.name || '').toLowerCase();
                const code = (c.code || '').toLowerCase();
                const phone = (c.phone || '').toLowerCase();
                return name.includes(val) || code.includes(val) || phone.includes(val);
            });
        }

        let html = '';
        if (isFilter) {
            html += `<div style="padding: 7px 10px; cursor: pointer; border-bottom: 1px solid #f1f5f9; font-weight: 700; color: #1e40af; background: #f8fafc;" onmousedown="window.PriceListManagementModule.selectCustomer('filter', '', '★ All Customers with Custom Pricing', '')">
                ★ All Customers with Custom Pricing
            </div>`;
        }

        if (filtered.length === 0) {
            html += `<div style="padding: 10px; color: #94a3b8; text-align: center;">No matching customers found</div>`;
        } else {
            filtered.forEach(c => {
                const codeBadge = c.code ? `<span style="font-size: 10px; background: #e2e8f0; color: #334155; padding: 1px 5px; border-radius: 3px; margin-right: 6px; font-weight: 600;">${c.code}</span>` : '';
                html += `
                    <div style="padding: 7px 10px; cursor: pointer; border-bottom: 1px solid #f1f5f9; font-size: 11px; color: #0f172a; transition: background 0.15s;" onmouseover="this.style.background='#eef3fc'" onmouseout="this.style.background='#ffffff'" onmousedown="window.PriceListManagementModule.selectCustomer('${target}', ${c.id}, '${encodeURIComponent(c.name)}', '${c.code || ''}')">
                        ${codeBadge}<strong>${c.name}</strong>
                    </div>
                `;
            });
        }

        dd.innerHTML = html;
        dd.style.display = 'block';

        if (isFilter) {
            this.filterCustomerTableInRealtime(val);
        }
    },

    filterCustomerTableInRealtime: function(query) {
        const tbody = document.getElementById('plm_cust_tbody');
        if (!tbody) return;
        const q = (query || '').toLowerCase().trim();
        const clearSearch = (!q || q.startsWith('🔍') || q.startsWith('★'));
        const headers = tbody.querySelectorAll('tr.plm-cust-header');

        headers.forEach(hdr => {
            const cId = hdr.getAttribute('data-cust-id');
            const cName = (hdr.getAttribute('data-cust-name') || '').toLowerCase();
            const isMatch = clearSearch || cName.includes(q);
            const isExpanded = (hdr.dataset.expanded === '1');

            hdr.style.display = isMatch ? '' : 'none';
            tbody.querySelectorAll(`tr.plm-cust-child[data-cust-id="${cId}"]`).forEach(ch => {
                ch.style.display = (isMatch && isExpanded) ? '' : 'none';
            });
            if (!isMatch || !isExpanded) {
                tbody.querySelectorAll(`tr.plm-brand-detail-row[data-cust-id="${cId}"]`).forEach(det => {
                    det.style.display = 'none';
                });
            }
        });
    },

    onCustomerSearchEnter: function(target) {
        const { input, dd } = this._getCustSearchEls(target);
        if (!input) return;
        const val = input.value.toLowerCase().trim();
        const customers = this.meta?.customers || [];
        const matched = customers.filter(c => {
            const name = (c.name || '').toLowerCase();
            const code = (c.code || '').toLowerCase();
            return name.includes(val) || code.includes(val);
        });
        if (matched.length > 0) {
            this.selectCustomer(target, matched[0].id, encodeURIComponent(matched[0].name || ''), matched[0].code || '');
        }
        if (dd) dd.style.display = 'none';
    },

    selectCustomer: function(target, id, encodedName, code) {
        const isFilter = (target === 'filter');
        const name = decodeURIComponent(encodedName || '');
        const { input, hidden, dd, clearBtn } = this._getCustSearchEls(target);

        if (hidden) hidden.value = id || '';
        if (input) {
            input.value = id ? `${code ? code + ' - ' : ''}${name}` : (isFilter ? '🔍 All Customers with Custom Pricing' : '');
        }
        if (clearBtn) {
            clearBtn.style.display = id ? 'block' : 'none';
        }
        if (dd) dd.style.display = 'none';

        if (isFilter) {
            this.loadCustomerPrices();
        }
    },

    clearCustomerFilter: function(target) {
        this.selectCustomer(target, '', '★ All Customers with Custom Pricing', '');
    },

    openSetCustomerPriceModalFor: function(custId) {
        this.openAddCustomerPriceModal();
        const cust = (this.meta?.customers || []).find(c => String(c.id) === String(custId));
        if (cust) {
            this.selectCustomer('modal', custId, cust.name, cust.code || '');
        }
    },

    loadCustomerPrices: async function() {
        const custId = document.getElementById('plm_cust_list_filter')?.value || '';
        const brandFilter = document.getElementById('plm_cust_brand_filter')?.value || '';
        const tbody = document.getElementById('plm_cust_tbody');
        const thead = document.getElementById('plm_cust_thead');
        if (!tbody) return;

        try {
            let url = `api/price_management.php?action=get_customer_price_list&company_id=${this.getCompanyId()}&customer_id=${custId}`;
            if (brandFilter && brandFilter !== 'all_items') {
                url += `&brand_id=${brandFilter}`;
            }
            const res = await fetch(url);
            const data = await res.json();

            if (data.status === 'success') {
                const rawItems = data.customer_prices || [];
                const countEl = document.getElementById('plm_cust_count');

                // Organize rows grouped by Customer
                const customerMap = {};
                rawItems.forEach(row => {
                    const cid = row.customer_id;
                    if (!customerMap[cid]) {
                        customerMap[cid] = {
                            customer_id: cid,
                            customer_name: row.customer_name || `Customer #${cid}`,
                            customer_code: row.customer_code || '',
                            customer_phone: row.customer_phone || '',
                            customer_email: row.customer_email || '',
                            items: []
                        };
                    }
                    customerMap[cid].items.push(row);
                });
                const customerList = Object.values(customerMap);

                // Case A: DEFAULT VIEW - All Brands (Brand-wise Summary Grouped by Customer)
                if (brandFilter === '') {
                    if (thead) {
                        thead.innerHTML = `
                            <tr>
                                <th style="width: 40px; text-align: center;">#</th>
                                <th>Brand</th>
                                <th style="width: 110px; text-align: center;">Items Affected</th>
                                <th class="num-cell" style="width: 120px;">Avg General Rate</th>
                                <th class="num-cell" style="width: 130px; background:#15803d; color:#fff;">Customized Rate</th>
                                <th class="num-cell" style="width: 100px;">Difference</th>
                                <th style="width: 160px;">Notes / Special Terms</th>
                                <th style="width: 195px; text-align: center;">Action</th>
                            </tr>
                        `;
                    }

                    let totalBrandsCount = 0;
                    let html = '';
                    const autoExpand = !!custId;

                    customerList.forEach((cust) => {
                        // Group this customer's items by brand
                        const brandMap = {};
                        cust.items.forEach(row => {
                            const bName = row.brand_name || 'Generic / Unbranded';
                            if (!brandMap[bName]) {
                                brandMap[bName] = {
                                    customer_id: cust.customer_id,
                                    customer_name: cust.customer_name,
                                    brand_name: bName,
                                    brand_id: null,
                                    items: [],
                                    notes: row.notes || ''
                                };
                                const matchedBrand = (this.meta?.brands || []).find(b => b.name === bName);
                                if (matchedBrand) brandMap[bName].brand_id = matchedBrand.id;
                            }
                            brandMap[bName].items.push(row);
                        });

                        const brandList = Object.values(brandMap);
                        totalBrandsCount += brandList.length;

                        const codeBadge = cust.customer_code ? `<span style="font-size: 10px; background: #e2e8f0; color: #334155; padding: 1px 6px; border-radius: 3px; font-weight: 700; margin-left: 4px;">${cust.customer_code}</span>` : '';

                        // Group Header Row for this Customer (Collapsible)
                        html += `
                            <tr data-cust-id="${cust.customer_id}" data-cust-name="${cust.customer_name}" data-expanded="${autoExpand ? '1' : '0'}" class="plm-cust-header" style="background: #eef2f6; border-top: 2px solid #cbd5e1; border-bottom: 1px solid #cbd5e1; cursor: pointer;" onclick="window.PriceListManagementModule.toggleCustomerCollapse('${cust.customer_id}')" title="Click to expand / collapse customer">
                                <td colspan="8" style="padding: 7px 12px;">
                                    <div style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 8px;">
                                        <div style="display: flex; align-items: center; gap: 8px;">
                                            <i id="plm_cust_icon_${cust.customer_id}" class="fas ${autoExpand ? 'fa-chevron-down' : 'fa-chevron-right'}" style="color:var(--theme-primary, #1F4E79); font-size:11px; width:12px;"></i>
                                            <span style="font-size: 13px; font-weight: 800; color: var(--theme-primary, #1F4E79);">
                                                <i class="fas fa-user-circle mr-1" style="color: var(--theme-primary, #1F4E79);"></i> ${cust.customer_name}
                                            </span>
                                            ${codeBadge}
                                            <span style="background: #f1f5f9; color: var(--theme-primary, #1F4E79); border: 1px solid #cbd5e1; font-size: 10.5px; font-weight: 700; padding: 2px 9px; border-radius: 12px;">
                                                <i class="fas fa-layer-group mr-1"></i> ${brandList.length} ${brandList.length === 1 ? 'Brand' : 'Brands'} Configured (${cust.items.length} Items)
                                            </span>
                                        </div>
                                        <div style="display: flex; gap: 6px; align-items: center;" onclick="event.stopPropagation();">
                                            <button type="button" class="plm-btn" style="background:#475569; color:#ffffff; font-size:10.5px; font-weight:600; padding:3px 10px; border:none; border-radius:3px; cursor:pointer;" onclick="window.PriceListManagementModule.openSetCustomerPriceModalFor(${cust.customer_id})" title="Add or update brands for this customer">
                                                <i class="fas fa-plus mr-1"></i> Set Brands
                                            </button>
                                        </div>
                                    </div>
                                </td>
                            </tr>
                        `;

                        // Brand Rows under this Customer
                        brandList.forEach((grp, bIdx) => {
                            const genPrices = grp.items.map(i => parseFloat(i.general_price || 0));
                            const custPrices = grp.items.map(i => parseFloat(i.custom_price || 0));
                            const avgGen = genPrices.reduce((a, b) => a + b, 0) / (genPrices.length || 1);
                            const avgCust = custPrices.reduce((a, b) => a + b, 0) / (custPrices.length || 1);
                            const allSameCust = custPrices.every(p => p === custPrices[0]);
                            const allSameGen = genPrices.every(p => p === genPrices[0]);

                            const displayGen = allSameGen ? genPrices[0].toFixed(2) : `${avgGen.toFixed(2)} (Avg)`;
                            const displayCust = allSameCust ? custPrices[0].toFixed(2) : `${avgCust.toFixed(2)} (Avg)`;
                            const diff = avgCust - avgGen;
                            const diffColor = diff > 0 ? '#15803d' : (diff < 0 ? '#dc2626' : '#64748b');
                            const diffSign = diff > 0 ? `+${diff.toFixed(2)}` : diff.toFixed(2);

                            // Build nested items rows for this brand
                            let itemsDetailRows = '';
                            grp.items.forEach((it, iIdx) => {
                                const itemGen = parseFloat(it.general_price || 0);
                                const itemCust = parseFloat(it.custom_price || 0);
                                const itemDiff = itemCust - itemGen;
                                const itemDiffColor = itemDiff > 0 ? '#15803d' : (itemDiff < 0 ? '#dc2626' : '#64748b');
                                const itemDiffSign = itemDiff > 0 ? `+${itemDiff.toFixed(2)}` : itemDiff.toFixed(2);
                                const sizeUnit = (it.size && it.size !== '-') ? `${it.size} (${it.unit || 'Pcs'})` : (it.unit || 'Pcs');

                                itemsDetailRows += `
                                    <tr style="background:#ffffff; border-bottom:1px solid #f1f5f9;">
                                        <td style="text-align:center; color:#64748b; font-size:10.5px; padding:5px 6px;">${iIdx + 1}</td>
                                        <td style="font-weight:600; color:#475569; padding:5px 8px;">${it.item_code || '-'}</td>
                                        <td style="font-weight:700; color:#0f172a; padding:5px 8px;">${it.item_name}</td>
                                        <td style="text-align:center; color:#64748b; font-size:10.5px; padding:5px 8px;">${sizeUnit}</td>
                                        <td class="num-cell" style="padding:5px 8px;">${itemGen.toFixed(2)}</td>
                                        <td class="plm-highlight-cell" style="font-weight:700; background:#f0fdf4; color:#15803d; padding:5px 8px;">${itemCust.toFixed(2)}</td>
                                        <td class="num-cell" style="font-weight:700; color:${itemDiffColor}; padding:5px 8px;">${itemDiffSign}</td>
                                        <td style="font-size:10.5px; color:#475569; padding:5px 8px;">${it.notes || '-'}</td>
                                        <td style="text-align:center; padding:5px 8px; white-space:nowrap;">
                                            <button type="button" class="plm-btn" style="padding:1px 6px; font-size:10px; margin-right:3px;" onclick="window.PriceListManagementModule.editCustomerPrice(${cust.customer_id}, ${it.item_id}, ${itemCust}, '${encodeURIComponent(it.notes || '')}')" title="Edit rate for this item">
                                                <i class="fas fa-edit"></i> Edit
                                            </button>
                                            <button type="button" class="plm-btn" style="padding:1px 6px; font-size:10px; color:#dc2626; border-color:#fca5a5; background:#fef2f2;" onclick="window.PriceListManagementModule.removeCustomerCustomRate({ mode: 'item', customerId: ${cust.customer_id}, customerName: '${encodeURIComponent(cust.customer_name || '').split("'").join('%27')}', itemId: ${it.item_id}, itemName: '${encodeURIComponent(it.item_name || '').split("'").join('%27')}' })" title="Remove custom rate & revert to Tier/General">
                                                <i class="fas fa-trash-alt"></i>
                                            </button>
                                        </td>
                                    </tr>
                                `;
                            });

                            html += `
                                <tr data-cust-id="${cust.customer_id}" data-cust-name="${cust.customer_name}" class="plm-brand-row plm-cust-child" style="display: ${autoExpand ? '' : 'none'}; background: #ffffff; border-bottom: 1px solid #f1f5f9; cursor: pointer; transition: background 0.15s;" onmouseover="this.style.background='#f8fafc'" onmouseout="this.style.background='#ffffff'" onclick="window.PriceListManagementModule.toggleBrandCollapse('${cust.customer_id}', '${bIdx}')" title="Click to view items of this brand">
                                    <td style="text-align: center; color: #64748b; font-size: 11px;">
                                        <i id="plm_brand_icon_${cust.customer_id}_${bIdx}" class="fas fa-chevron-right" style="transition: transform 0.2s; font-size: 10px; color:var(--theme-primary, #1F4E79); margin-right: 3px;"></i>${bIdx + 1}
                                    </td>
                                    <td style="font-weight: 700; color: #0f172a; padding-left: 14px;">
                                        <i class="fas fa-tag mr-1" style="color: var(--theme-primary, #1F4E79);"></i> ${grp.brand_name}
                                    </td>
                                    <td style="text-align: center;">
                                        <span style="background: #f1f5f9; color: var(--theme-primary, #1F4E79); padding: 2px 8px; border-radius: 12px; font-weight: 700; font-size: 10px;">
                                            ${grp.items.length} ${grp.items.length === 1 ? 'Item' : 'Items'} <i class="fas fa-caret-down ml-1"></i>
                                        </span>
                                    </td>
                                    <td class="num-cell" style="font-weight: 600;">${displayGen}</td>
                                    <td class="plm-highlight-cell" style="font-weight: 700; background: #f0fdf4; color: #15803d;">${displayCust}</td>
                                    <td class="num-cell" style="font-weight: 700; color: ${diffColor};">${diffSign}</td>
                                    <td style="font-size: 10.5px; color: #475569;">${grp.notes || '-'}</td>
                                    <td style="text-align: center; white-space: nowrap;" onclick="event.stopPropagation();">
                                        <button type="button" class="plm-btn" style="padding: 2px 8px; font-size: 10.5px; margin-right: 4px;" onclick="window.PriceListManagementModule.openBrandPriceEdit(${cust.customer_id}, '${encodeURIComponent(grp.brand_name)}', ${allSameCust ? custPrices[0] : avgCust}, '${encodeURIComponent(grp.notes || '')}', ${grp.brand_id || 0})" title="Edit rate for all items of this brand">
                                            <i class="fas fa-edit"></i> Edit
                                        </button>
                                        <button type="button" class="plm-btn" style="padding: 2px 8px; font-size: 10px; background: #f8fafc; margin-right: 4px;" onclick="window.PriceListManagementModule.toggleBrandCollapse('${cust.customer_id}', '${bIdx}')" title="Expand / Collapse items">
                                            <i id="plm_btn_icon_${cust.customer_id}_${bIdx}" class="fas fa-list-ul mr-1"></i> Items
                                        </button>
                                        <button type="button" class="plm-btn" style="padding: 2px 7px; font-size: 10px; color: #dc2626; border-color: #fca5a5; background: #fef2f2;" onclick="window.PriceListManagementModule.removeCustomerCustomRate({ mode: 'brand', customerId: ${cust.customer_id}, customerName: '${encodeURIComponent(cust.customer_name || '').split("'").join('%27')}', brandId: ${grp.brand_id || 0}, brandName: '${encodeURIComponent(grp.brand_name || '').split("'").join('%27')}', count: ${grp.items.length} })" title="Remove brand custom rate (revert to Customer Tier / General)">
                                            <i class="fas fa-trash-alt"></i> Remove
                                        </button>
                                    </td>
                                </tr>

                                <!-- EXPANDABLE ITEMS PANEL DIRECTLY UNDER BRAND -->
                                <tr id="plm_brand_items_${cust.customer_id}_${bIdx}" data-cust-id="${cust.customer_id}" data-cust-name="${cust.customer_name}" class="plm-brand-detail-row" style="display: none; background: #f8fafc;">
                                    <td colspan="8" style="padding: 2px 14px 10px 32px; background: #f8fafc;">
                                        <div style="background: #ffffff; border: 1px solid #cbd5e1; border-radius: 5px; overflow: hidden; margin-top: 2px; box-shadow: 0 2px 6px rgba(0,0,0,0.05);">
                                            <div style="background: #f1f5f9; padding: 6px 12px; font-size: 11px; font-weight: 700; color: var(--theme-primary, #1F4E79); border-bottom: 1px solid #e2e8f0; display: flex; justify-content: space-between; align-items: center;">
                                                <span><i class="fas fa-boxes mr-1" style="color: var(--theme-primary, #1F4E79);"></i> Items under <strong>${grp.brand_name}</strong> (${grp.items.length} Items)</span>
                                                <span style="font-size: 10.5px; color: #64748b;">Customer: <strong>${cust.customer_name}</strong></span>
                                            </div>
                                            <table class="plm-table" style="font-size: 11px; margin: 0; width: 100%;">
                                                <thead>
                                                    <tr style="background: #f8fafc; color: #475569; font-size: 10.5px; border-bottom: 1px solid #cbd5e1;">
                                                        <th style="width: 30px; text-align: center;">#</th>
                                                        <th style="width: 110px;">Item Code</th>
                                                        <th>Item Name / Description</th>
                                                        <th style="width: 100px; text-align: center;">Size / Unit</th>
                                                        <th class="num-cell" style="width: 100px;">General Rate</th>
                                                        <th class="num-cell" style="width: 110px; color: #15803d; font-weight: 700; background: #f0fdf4;">Customer Rate</th>
                                                        <th class="num-cell" style="width: 90px;">Difference</th>
                                                        <th style="width: 140px;">Notes</th>
                                                        <th style="width: 110px; text-align: center;">Action</th>
                                                    </tr>
                                                </thead>
                                                <tbody>
                                                    ${itemsDetailRows}
                                                </tbody>
                                            </table>
                                        </div>
                                    </td>
                                </tr>
                            `;
                        });
                    });

                    if (countEl) countEl.innerText = `${customerList.length} Customers • ${totalBrandsCount} Brands (${rawItems.length} Items)`;

                    if (html === '') {
                        html = `<tr><td colspan="8" style="text-align:center; padding:25px; color:#94a3b8;">No customer-specific brand prices found. Click "+ Set Price" to create one.</td></tr>`;
                    }
                    tbody.innerHTML = html;

                } else {
                    // Case B: ITEM-WISE VIEW (All Items or specific Brand filter, Grouped by Customer)
                    if (thead) {
                        thead.innerHTML = `
                            <tr>
                                <th style="width: 40px; text-align: center;">#</th>
                                <th style="width: 110px;">Item Code</th>
                                <th>Item Name</th>
                                <th style="width: 120px;">Brand</th>
                                <th class="num-cell" style="width: 110px;">General Rate</th>
                                <th class="num-cell" style="width: 120px; background:#15803d; color:#fff;">Customized Rate</th>
                                <th class="num-cell" style="width: 100px;">Difference</th>
                                <th style="width: 160px;">Notes / Special Terms</th>
                                <th style="width: 110px; text-align: center;">Action</th>
                            </tr>
                        `;
                    }

                    if (countEl) countEl.innerText = `${customerList.length} Customers • ${rawItems.length} Items`;

                    let html = '';
                    const autoExpand = !!custId;
                    customerList.forEach((cust) => {
                        const codeBadge = cust.customer_code ? `<span style="font-size: 10px; background: #e2e8f0; color: #334155; padding: 1px 6px; border-radius: 3px; font-weight: 700; margin-left: 4px;">${cust.customer_code}</span>` : '';

                        // Customer Group Header (Collapsible)
                        html += `
                            <tr data-cust-id="${cust.customer_id}" data-cust-name="${cust.customer_name}" data-expanded="${autoExpand ? '1' : '0'}" class="plm-cust-header" style="background: #eef2f6; border-top: 2px solid #cbd5e1; border-bottom: 1px solid #cbd5e1; cursor: pointer;" onclick="window.PriceListManagementModule.toggleCustomerCollapse('${cust.customer_id}')" title="Click to expand / collapse customer">
                                <td colspan="9" style="padding: 7px 12px;">
                                    <div style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 8px;">
                                        <div style="display: flex; align-items: center; gap: 8px;">
                                            <i id="plm_cust_icon_${cust.customer_id}" class="fas ${autoExpand ? 'fa-chevron-down' : 'fa-chevron-right'}" style="color:var(--theme-primary, #1F4E79); font-size:11px; width:12px;"></i>
                                            <span style="font-size: 13px; font-weight: 800; color: var(--theme-primary, #1F4E79);">
                                                <i class="fas fa-user-circle mr-1" style="color: var(--theme-primary, #1F4E79);"></i> ${cust.customer_name}
                                            </span>
                                            ${codeBadge}
                                            <span style="background: #f1f5f9; color: var(--theme-primary, #1F4E79); border: 1px solid #cbd5e1; font-size: 10.5px; font-weight: 700; padding: 2px 9px; border-radius: 12px;">
                                                ${cust.items.length} Items Configured
                                            </span>
                                        </div>
                                    </div>
                                </td>
                            </tr>
                        `;

                        // Item Rows under this Customer
                        cust.items.forEach((row, iIdx) => {
                            const gen = parseFloat(row.general_price || 0);
                            const custRate = parseFloat(row.custom_price || 0);
                            const diff = custRate - gen;
                            const diffColor = diff > 0 ? '#15803d' : (diff < 0 ? '#dc2626' : '#64748b');
                            const diffSign = diff > 0 ? `+${diff.toFixed(2)}` : diff.toFixed(2);

                            html += `
                                <tr data-cust-id="${cust.customer_id}" data-cust-name="${cust.customer_name}" class="plm-cust-child" style="display: ${autoExpand ? '' : 'none'}; background: #ffffff; border-bottom: 1px solid #f1f5f9;">
                                    <td style="text-align: center; color: #64748b; font-size: 11px;">${iIdx + 1}</td>
                                    <td style="font-weight: 600; padding-left: 18px;">${row.item_code}</td>
                                    <td>${row.item_name}</td>
                                    <td><span style="font-weight: 600; color: var(--theme-primary, #1F4E79);">${row.brand_name || '-'}</span></td>
                                    <td class="num-cell">${gen.toFixed(2)}</td>
                                    <td class="plm-highlight-cell" style="font-weight: 700; background: #f0fdf4; color: #15803d;">${custRate.toFixed(2)}</td>
                                    <td class="num-cell" style="font-weight: 700; color: ${diffColor};">${diffSign}</td>
                                    <td style="font-size: 10.5px; color: #475569;">${row.notes || '-'}</td>
                                    <td style="text-align: center; white-space: nowrap;">
                                        <button type="button" class="plm-btn" style="padding: 2px 6px; font-size: 10px; margin-right: 3px;" onclick="window.PriceListManagementModule.editCustomerPrice(${row.customer_id}, ${row.item_id}, ${custRate}, '${encodeURIComponent(row.notes || '')}')">
                                            <i class="fas fa-edit"></i> Edit
                                        </button>
                                        <button type="button" class="plm-btn" style="padding: 2px 6px; font-size: 10px; color:#dc2626; border-color:#fca5a5; background:#fef2f2;" onclick="window.PriceListManagementModule.removeCustomerCustomRate({ mode: 'item', customerId: ${row.customer_id}, customerName: '${encodeURIComponent(cust.customer_name || '').split("'").join('%27')}', itemId: ${row.item_id}, itemName: '${encodeURIComponent(row.item_name || '').split("'").join('%27')}' })" title="Remove custom rate & revert to Tier/General">
                                            <i class="fas fa-trash-alt"></i>
                                        </button>
                                    </td>
                                </tr>
                            `;
                        });
                    });

                    if (html === '') {
                        html = `<tr><td colspan="9" style="text-align:center; padding:25px; color:#94a3b8;">No customer-specific customized prices set yet. Click "+ Set Customer Custom Price" to create one.</td></tr>`;
                    }
                    tbody.innerHTML = html;
                }
            }
        } catch (e) {
            console.error("PriceListManagementModule: Error loading customer prices:", e);
        }
    },

    toggleCustomerCollapse: function(custId, forceState = null) {
        const tbody = document.getElementById('plm_cust_tbody');
        if (!tbody) return;
        const hdr = tbody.querySelector(`tr.plm-cust-header[data-cust-id="${custId}"]`);
        if (!hdr) return;

        const expand = (forceState !== null) ? !!forceState : (hdr.dataset.expanded !== '1');
        hdr.dataset.expanded = expand ? '1' : '0';

        const icon = document.getElementById(`plm_cust_icon_${custId}`);
        if (icon) icon.className = `fas ${expand ? 'fa-chevron-down' : 'fa-chevron-right'}`;

        tbody.querySelectorAll(`tr.plm-cust-child[data-cust-id="${custId}"]`).forEach(ch => {
            ch.style.display = expand ? '' : 'none';
        });

        if (!expand) {
            tbody.querySelectorAll(`tr.plm-brand-detail-row[data-cust-id="${custId}"]`).forEach(det => {
                det.style.display = 'none';
            });
            tbody.querySelectorAll(`tr.plm-brand-row[data-cust-id="${custId}"] [id^="plm_btn_icon_"]`).forEach(ic => {
                ic.className = 'fas fa-list-ul mr-1';
            });
            tbody.querySelectorAll(`tr.plm-brand-row[data-cust-id="${custId}"] [id^="plm_brand_icon_"]`).forEach(ic => {
                ic.className = 'fas fa-chevron-right';
            });
        }
    },

    toggleAllCustomers: function(expand) {
        const tbody = document.getElementById('plm_cust_tbody');
        if (!tbody) return;
        tbody.querySelectorAll('tr.plm-cust-header').forEach(hdr => {
            if (hdr.style.display === 'none') return;
            this.toggleCustomerCollapse(hdr.getAttribute('data-cust-id'), !!expand);
        });
    },

    toggleBrandCollapse: function(custId, bIdx) {
        const panel = document.getElementById(`plm_brand_items_${custId}_${bIdx}`);
        const icon = document.getElementById(`plm_brand_icon_${custId}_${bIdx}`);
        const btnIcon = document.getElementById(`plm_btn_icon_${custId}_${bIdx}`);
        if (!panel) return;

        const isHidden = (panel.style.display === 'none' || panel.style.display === '');
        if (isHidden) {
            panel.style.display = 'table-row';
            if (icon) icon.className = 'fas fa-chevron-down text-primary';
            if (btnIcon) btnIcon.className = 'fas fa-chevron-up mr-1 text-primary';
        } else {
            panel.style.display = 'none';
            if (icon) icon.className = 'fas fa-chevron-right text-primary';
            if (btnIcon) btnIcon.className = 'fas fa-list-ul mr-1';
        }
    },

    drillDownBrand: function(brandId) {
        const filterEl = document.getElementById('plm_cust_brand_filter');
        if (filterEl) {
            filterEl.value = brandId ? String(brandId) : 'all_items';
            this.loadCustomerPrices();
        }
    },

    openBrandPriceEdit: function(custId, encodedBrandName, currentPrice, encodedNotes, brandId) {
        const brandName = decodeURIComponent(encodedBrandName || '');
        const modal = document.getElementById('plm_cust_modal');
        if (!modal) return;
        modal.style.display = 'flex';

        this.modalBrandList = [];
        this.renderModalBrandsTable();

        // Customer selection
        const cust = (this.meta?.customers || []).find(c => String(c.id) === String(custId));
        this.selectCustomer('modal', custId, cust?.name || '', cust?.code || '');

        // Pricing mode: Brand
        const brandRadio = document.querySelector('input[name="plm_modal_pricing_mode"][value="brand"]');
        if (brandRadio) brandRadio.checked = true;
        this.onModalPricingModeChange('brand');

        // Brand dropdown match
        let targetBrandId = brandId;
        if (!targetBrandId) {
            const matched = (this.meta?.brands || []).find(b => b.name === brandName);
            if (matched) targetBrandId = matched.id;
        }

        const brandSel = document.getElementById('plm_modal_brand_select');
        if (brandSel && targetBrandId) {
            brandSel.value = targetBrandId;
            this.onModalBrandSelect(targetBrandId);
        }

        document.getElementById('plm_modal_custom_rate').value = parseFloat(currentPrice || 0).toFixed(2);
        document.getElementById('plm_modal_notes').value = decodeURIComponent(encodedNotes || '');
    },

    onModalPricingModeChange: function(mode) {
        const rowItem = document.getElementById('plm_modal_row_item');
        const rowBrand = document.getElementById('plm_modal_row_brand');
        const rowBrandInfo = document.getElementById('plm_modal_brand_info_row');
        const genLabel = document.getElementById('plm_modal_gen_rate_label');
        const addBrandBar = document.getElementById('plm_modal_add_brand_bar');
        const tableWrapper = document.getElementById('plm_modal_brands_table_wrapper');

        if (mode === 'brand') {
            if (rowItem) rowItem.style.display = 'none';
            if (rowBrand) rowBrand.style.display = 'flex';
            if (rowBrandInfo) rowBrandInfo.style.display = 'flex';
            if (addBrandBar) addBrandBar.style.display = 'flex';
            if (tableWrapper) tableWrapper.style.display = this.modalBrandList.length > 0 ? 'block' : 'none';
            if (genLabel) genLabel.innerText = 'Avg General Rate';
            const brandId = document.getElementById('plm_modal_brand_select')?.value;
            this.onModalBrandSelect(brandId);
        } else {
            if (rowItem) rowItem.style.display = 'flex';
            if (rowBrand) rowBrand.style.display = 'none';
            if (rowBrandInfo) rowBrandInfo.style.display = 'none';
            if (addBrandBar) addBrandBar.style.display = 'none';
            if (tableWrapper) tableWrapper.style.display = 'none';
            if (genLabel) genLabel.innerText = 'General Rate';
            const itemId = document.getElementById('plm_modal_item_select')?.value;
            this.onModalItemSelect(itemId);
        }
    },

    onModalBrandSelect: function(brandId) {
        const infoEl = document.getElementById('plm_modal_brand_info');
        const genRateEl = document.getElementById('plm_modal_gen_rate');
        const customRateEl = document.getElementById('plm_modal_custom_rate');

        if (!brandId) {
            if (infoEl) infoEl.innerHTML = '<i class="fas fa-info-circle mr-1"></i> Please select a brand to view affected items.';
            if (genRateEl) genRateEl.value = '0.00';
            return;
        }

        const brandItems = (this.meta.items || []).filter(i => String(i.brand_id) === String(brandId));
        const count = brandItems.length;

        if (count === 0) {
            if (infoEl) infoEl.innerHTML = `<span style="color:#dc2626;"><i class="fas fa-exclamation-triangle mr-1"></i> No items found under this brand.</span>`;
            if (genRateEl) genRateEl.value = '0.00';
            return;
        }

        const prices = brandItems.map(i => parseFloat(i.selling_price || 0));
        const allSame = prices.every(p => p === prices[0]);
        const avgPrice = (prices.reduce((a, b) => a + b, 0) / count).toFixed(2);
        const displayRate = allSame ? prices[0].toFixed(2) : `${avgPrice} (Avg)`;

        if (infoEl) {
            infoEl.innerHTML = `<i class="fas fa-check-circle mr-1 text-success"></i> <strong>${count} item(s)</strong> found under this brand.`;
        }
        if (genRateEl) genRateEl.value = displayRate;
        if (customRateEl && (parseFloat(customRateEl.value) === 0 || !customRateEl.value)) {
            customRateEl.value = parseFloat(prices[0] || 0).toFixed(2);
        }
    },

    addBrandToModalList: function() {
        const brandSel = document.getElementById('plm_modal_brand_select');
        const brandId = brandSel ? brandSel.value : '';
        const brandName = brandSel && brandSel.selectedIndex >= 0 ? brandSel.options[brandSel.selectedIndex].text.replace(/^🏷️\s*/, '').replace(/^-- Select Brand --\s*/, '') : '';
        const genRate = parseFloat(document.getElementById('plm_modal_gen_rate')?.value || 0);
        const customRate = parseFloat(document.getElementById('plm_modal_custom_rate')?.value || 0);
        const customDisc = Math.max(0, Math.min(100, parseFloat(document.getElementById('plm_modal_custom_disc')?.value || 0)));
        const notes = document.getElementById('plm_modal_notes')?.value.trim() || '';

        if (!brandId) {
            alert("Barahe karam pehly Brand select karein.");
            return;
        }
        if (customRate <= 0 && customDisc <= 0) {
            alert("Barahe karam Custom Rate ya Custom Disc % darj karein.");
            return;
        }

        const existingIdx = this.modalBrandList.findIndex(b => String(b.brand_id) === String(brandId));
        if (existingIdx >= 0) {
            this.modalBrandList[existingIdx].custom_price = customRate;
            this.modalBrandList[existingIdx].discount_pct = customDisc;
            this.modalBrandList[existingIdx].notes = notes;
        } else {
            this.modalBrandList.push({
                brand_id: brandId,
                brand_name: brandName,
                general_price: genRate,
                custom_price: customRate,
                discount_pct: customDisc,
                notes: notes
            });
        }

        this.renderModalBrandsTable();

        // Reset inputs for adding the next brand smoothly without closing
        brandSel.value = '';
        document.getElementById('plm_modal_gen_rate').value = '0.00';
        document.getElementById('plm_modal_custom_rate').value = '0.00';
        const discEl = document.getElementById('plm_modal_custom_disc');
        if (discEl) discEl.value = '0.00';
        document.getElementById('plm_modal_notes').value = '';
        const infoEl = document.getElementById('plm_modal_brand_info');
        if (infoEl) infoEl.innerHTML = '<i class="fas fa-check-circle mr-1 text-success"></i> Brand added to list! Select another brand or click Save.';
    },

    removeBrandFromModalList: function(idx) {
        this.modalBrandList.splice(idx, 1);
        this.renderModalBrandsTable();
    },

    renderModalBrandsTable: function() {
        const wrapper = document.getElementById('plm_modal_brands_table_wrapper');
        const tbody = document.getElementById('plm_modal_brands_tbody');
        if (!wrapper || !tbody) return;

        if (this.modalBrandList.length === 0) {
            wrapper.style.display = 'none';
            tbody.innerHTML = '';
            return;
        }

        wrapper.style.display = 'block';
        let html = '';
        this.modalBrandList.forEach((b, i) => {
            html += `
                <tr style="border-bottom: 1px solid #f1f5f9;">
                    <td style="text-align:center; color:#64748b;">${i + 1}</td>
                    <td style="font-weight:700; color:#1e293b;">${b.brand_name}</td>
                    <td class="num-cell">${parseFloat(b.general_price).toFixed(2)}</td>
                    <td class="num-cell" style="font-weight:700; color:#15803d;">${parseFloat(b.custom_price).toFixed(2)}</td>
                    <td class="num-cell" style="font-weight:700; color:#0369a1;">${parseFloat(b.discount_pct || 0).toFixed(2)}%</td>
                    <td style="font-size:10px; color:#475569;">${b.notes || '-'}</td>
                    <td style="text-align:center;">
                        <button type="button" class="plm-btn" style="padding:1px 6px; color:#dc2626; border-color:#fca5a5;" onclick="window.PriceListManagementModule.removeBrandFromModalList(${i})" title="Remove Brand">
                            <i class="fas fa-trash"></i>
                        </button>
                    </td>
                </tr>
            `;
        });
        tbody.innerHTML = html;
    },

    openAddCustomerPriceModal: function() {
        const modal = document.getElementById('plm_cust_modal');
        if (modal) {
            modal.style.display = 'flex';
            this.modalBrandList = [];
            this.renderModalBrandsTable();

            const modeRow = document.getElementById('plm_modal_mode_row');
            if (modeRow) modeRow.style.display = 'flex';

            // Pre-select customer if filter has one
            const filterCust = document.getElementById('plm_cust_list_filter')?.value || '';
            const cust = (this.meta?.customers || []).find(c => String(c.id) === String(filterCust));
            if (filterCust && cust) {
                this.selectCustomer('modal', filterCust, cust.name, cust.code || '');
            } else {
                this.selectCustomer('modal', '', '', '');
            }

            // Default mode to Brand
            const brandRadio = document.querySelector('input[name="plm_modal_pricing_mode"][value="brand"]');
            if (brandRadio) brandRadio.checked = true;
            this.onModalPricingModeChange('brand');

            // Reset brand inputs
            const brandSel = document.getElementById('plm_modal_brand_select');
            if (brandSel) brandSel.value = '';
            document.getElementById('plm_modal_gen_rate').value = '0.00';
            document.getElementById('plm_modal_custom_rate').value = '0.00';
            const modalDiscReset = document.getElementById('plm_modal_custom_disc');
            if (modalDiscReset) modalDiscReset.value = '0.00';
            document.getElementById('plm_modal_notes').value = '';
        }
    },

    onModalItemSelect: function(itemId) {
        if (!itemId) return;
        const itm = (this.meta.items || []).find(i => String(i.id) === String(itemId));
        if (itm) {
            const genRate = parseFloat(itm.selling_price || 0);
            document.getElementById('plm_modal_gen_rate').value = genRate.toFixed(2);
            document.getElementById('plm_modal_custom_rate').value = genRate.toFixed(2);
        }
    },

    editCustomerPrice: function(custId, itemId, currentPrice, encodedNotes) {
        const modal = document.getElementById('plm_cust_modal');
        if (!modal) return;
        modal.style.display = 'flex';

        this.modalBrandList = [];
        this.renderModalBrandsTable();

        const itemRadio = document.querySelector('input[name="plm_modal_pricing_mode"][value="item"]');
        if (itemRadio) itemRadio.checked = true;
        this.onModalPricingModeChange('item');
        const modeRow = document.getElementById('plm_modal_mode_row');
        if (modeRow) modeRow.style.display = 'none';

        const cust = (this.meta?.customers || []).find(c => String(c.id) === String(custId));
        this.selectCustomer('modal', custId, cust?.name || '', cust?.code || '');

        document.getElementById('plm_modal_item_select').value = itemId;
        this.onModalItemSelect(itemId);
        document.getElementById('plm_modal_custom_rate').value = currentPrice.toFixed(2);
        document.getElementById('plm_modal_notes').value = decodeURIComponent(encodedNotes || '');
    },

    saveCustomerModalPrice: async function() {
        const custId = document.getElementById('plm_modal_cust_select')?.value;
        const mode = document.querySelector('input[name="plm_modal_pricing_mode"]:checked')?.value || 'brand';

        if (!custId) {
            alert("Barahe karam Customer select karein.");
            return;
        }

        let payload = {
            customer_id: custId,
            mode: mode
        };

        if (mode === 'brand') {
            // Auto-include currently typed brand if user hasn't pressed '+ Add Brand' yet
            const curBrandId = document.getElementById('plm_modal_brand_select')?.value;
            const curRate = parseFloat(document.getElementById('plm_modal_custom_rate')?.value || 0);
            const curDisc = Math.max(0, Math.min(100, parseFloat(document.getElementById('plm_modal_custom_disc')?.value || 0)));
            const curNotes = document.getElementById('plm_modal_notes')?.value.trim() || '';

            if (curBrandId && (curRate > 0 || curDisc > 0)) {
                const existingIdx = this.modalBrandList.findIndex(b => String(b.brand_id) === String(curBrandId));
                if (existingIdx < 0) {
                    const brandSel = document.getElementById('plm_modal_brand_select');
                    const bName = brandSel && brandSel.selectedIndex >= 0 ? brandSel.options[brandSel.selectedIndex].text.replace(/^🏷️\s*/, '') : '';
                    this.modalBrandList.push({
                        brand_id: curBrandId,
                        brand_name: bName,
                        custom_price: curRate,
                        discount_pct: curDisc,
                        notes: curNotes
                    });
                }
            }

            if (this.modalBrandList.length === 0) {
                alert("Barahe karam kam az kam 1 Brand select kar ke '+ Add Brand to List' dabayein.");
                return;
            }

            payload.brands = this.modalBrandList;
        } else {
            const itemId = document.getElementById('plm_modal_item_select')?.value;
            const price = parseFloat(document.getElementById('plm_modal_custom_rate')?.value || 0);
            const disc = Math.max(0, Math.min(100, parseFloat(document.getElementById('plm_modal_custom_disc')?.value || 0)));
            const notes = document.getElementById('plm_modal_notes')?.value.trim() || '';

            if (!itemId) {
                alert("Barahe karam Item select karein.");
                return;
            }
            if (price <= 0 && disc <= 0) {
                alert("Barahe karam Custom Rate ya Custom Disc % darj karein.");
                return;
            }
            payload.item_id = itemId;
            payload.custom_price = price;
            payload.discount_pct = disc;
            payload.notes = notes;
        }

        const adminPassword = typeof window.requestERPAdminPassword === 'function'
            ? await window.requestERPAdminPassword(`Saving customer customized price(s) (${mode === 'brand' ? payload.brands.length + ' Brand(s)' : 'Single Item'}).`)
            : prompt('Enter Admin Password to save customer customized price:');
        if (!adminPassword) return;
        payload.admin_password = adminPassword;

        try {
            const res = await fetch(`api/price_management.php?action=save_customer_price&company_id=${this.getCompanyId()}`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });
            const data = await res.json();
            if (data.status === 'success') {
                alert("✓ " + (data.message || 'Customer custom price saved successfully!'));
                document.getElementById('plm_cust_modal').style.display = 'none';
                this.modalBrandList = [];
                this.renderModalBrandsTable();
                this.loadCustomerPrices();
                this.calculatePreview();
            } else {
                alert("✕ Error: " + (data.message || 'Failed to save custom price'));
            }
        } catch (e) {
            console.error(e);
            alert("Network error while saving custom price.");
        }
    },

    removeCustomerCustomRate: async function(opts = {}) {
        const mode = opts.mode || 'item';
        const custName = decodeURIComponent(opts.customerName || 'Customer');
        const label = mode === 'brand'
            ? `Brand "${decodeURIComponent(opts.brandName || '')}" (${opts.count || 0} items)`
            : `Item "${decodeURIComponent(opts.itemName || '')}"`;

        const promptMsg = `Remove custom rates for ${label} from "${custName}"?\n` +
                          `• Is ke baad yeh customer khud-ba-khud apne assigned Price Tier ya General Price List par wapas chala jayega.`;

        const adminPassword = typeof window.requestERPAdminPassword === 'function'
            ? await window.requestERPAdminPassword(promptMsg)
            : prompt(`${promptMsg}\n\nEnter Admin Password to confirm:`);
        if (!adminPassword) return;

        try {
            const res = await fetch(`api/price_management.php?action=delete_customer_price&company_id=${this.getCompanyId()}`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    company_id: this.getCompanyId(),
                    customer_id: opts.customerId,
                    mode: mode,
                    brand_id: opts.brandId || 0,
                    item_id: opts.itemId || 0,
                    admin_password: adminPassword
                })
            });
            const data = await res.json();
            if (data.status === 'success') {
                alert('✓ ' + (data.message || 'Custom rate removed!'));
                this.loadCustomerPrices();
                this.calculatePreview();
            } else {
                alert('✕ Error: ' + (data.message || 'Failed to remove custom rate'));
            }
        } catch (e) {
            console.error('removeCustomerCustomRate error:', e);
            alert('Network error while removing custom rate.');
        }
    },

    // 10. Tab 4: Brand-wise Pricing Stats
    loadBrandPricingStats: async function() {
        const tbody = document.getElementById('plm_brand_pricing_tbody');
        if (!tbody) return;

        try {
            const res = await fetch(`api/price_management.php?action=get_brand_pricing_stats&company_id=${this.getCompanyId()}`);
            const data = await res.json();

            if (data.status === 'success') {
                let html = '';
                (data.brands || []).forEach((b, idx) => {
                    const avg = parseFloat(b.avg_price || 0);
                    const min = parseFloat(b.min_price || 0);
                    const max = parseFloat(b.max_price || 0);
                    html += `
                        <tr>
                            <td style="text-align:center; color:#64748b;">${idx + 1}</td>
                            <td style="font-weight:700; color:#1e293b;">${b.brand_name}</td>
                            <td class="num-cell" style="font-weight:700;">${b.total_items}</td>
                            <td class="num-cell">${avg.toFixed(2)}</td>
                            <td class="num-cell">${min.toFixed(2)}</td>
                            <td class="num-cell">${max.toFixed(2)}</td>
                            <td style="text-align:center;">
                                <button class="plm-btn plm-btn-primary" style="padding:2px 8px; font-size:10.5px;" onclick="window.PriceListManagementModule.quickAdjustBrand(${b.id}, '${b.brand_name}')">
                                    <i class="fas fa-edit mr-1"></i> Quick Adjust
                                </button>
                            </td>
                        </tr>
                    `;
                });

                if (html === '') {
                    html = `<tr><td colspan="7" style="text-align:center; padding:25px; color:#94a3b8;">No brands found</td></tr>`;
                }
                tbody.innerHTML = html;
            }
        } catch (e) {
            console.error("PriceListManagementModule: Error loading brand pricing stats:", e);
        }
    },

    quickAdjustBrand: function(brandId, brandName) {
        this.switchTab('bulk_revision');
        const brandSelect = document.getElementById('plm_brand');
        if (brandSelect) {
            brandSelect.value = brandId;
            this.triggerAutoPreview();
        }
    },

    // 11. Tab 5: Revision History & 1-Click Rollback
    loadHistory: async function() {
        const from = document.getElementById('plm_hist_from')?.value || '';
        const to = document.getElementById('plm_hist_to')?.value || '';
        const status = document.getElementById('plm_hist_status')?.value || '';
        const search = document.getElementById('plm_hist_search')?.value.trim() || '';

        const tbody = document.getElementById('plm_history_tbody');
        if (!tbody) return;

        try {
            const url = `api/price_management.php?action=get_history&company_id=${this.getCompanyId()}&from_date=${from}&to_date=${to}&status=${status}&search=${encodeURIComponent(search)}`;
            const res = await fetch(url);
            const data = await res.json();

            if (data.status === 'success') {
                const countEl = document.getElementById('plm_hist_count');
                if (countEl) countEl.innerText = data.count || data.history.length;

                let html = '';
                (data.history || []).forEach((row, idx) => {
                    const statusBadge = row.status === 'Active' 
                        ? `<span class="badge" style="background:#dcfce7; color:#15803d; font-size:10px; padding:2px 6px; border-radius:3px; font-weight:700;">Active</span>`
                        : (row.status === 'Future'
                            ? `<span class="badge" style="background:#fef3c7; color:#b45309; font-size:10px; padding:2px 6px; border-radius:3px; font-weight:700;">Future</span>`
                            : `<span class="badge" style="background:#fee2e2; color:#b91c1c; font-size:10px; padding:2px 6px; border-radius:3px; font-weight:700;">Reversed</span>`);

                    const canRollback = row.status !== 'Reversed';

                    html += `
                        <tr>
                            <td style="text-align:center; color:#64748b;">${idx + 1}</td>
                            <td style="font-weight:700; color:#1e293b;">${row.revision_no}</td>
                            <td>${row.revision_date}</td>
                            <td style="font-weight:600;">${row.effective_date}</td>
                            <td style="text-align:center;">${row.adjustment_type}</td>
                            <td>${(row.apply_to || 'All Customers')}${row.price_tier && row.price_tier !== 'General' ? ` <span style="background:${row.price_tier === 'All' ? '#dcfce7' : '#dbeafe'};color:${row.price_tier === 'All' ? '#15803d' : '#1d4ed8'};padding:1px 5px;border-radius:3px;font-size:9.5px;font-weight:700;">${row.price_tier === 'All' ? 'All 3 Price Lists' : row.price_tier}</span>` : ''}</td>
                            <td>${row.adjustment_method}</td>
                            <td class="num-cell" style="font-weight:700;">${row.adjustment_method === 'Percentage' ? row.adjustment_value + '%' : 'Rs. ' + parseFloat(row.adjustment_value).toFixed(2)}</td>
                            <td class="num-cell">${row.total_items_affected || 0}</td>
                            <td style="text-align:center;">${statusBadge}</td>
                            <td style="font-size:10.5px; color:#475569;">${row.remarks || '-'}</td>
                            <td>${row.created_by || 'Admin'}</td>
                            <td style="text-align:center; white-space:nowrap;">
                                <button class="plm-btn" style="padding:2px 6px; font-size:10px;" onclick="window.PriceListManagementModule.viewRevisionDetails(${row.id})">
                                    <i class="fas fa-eye"></i> View
                                </button>
                                ${canRollback ? `
                                    <button class="plm-btn" style="padding:2px 6px; font-size:10px; color:#dc2626; border-color:#fca5a5;" onclick="window.PriceListManagementModule.rollbackRevision(${row.id}, '${row.revision_no}')">
                                        <i class="fas fa-undo"></i> Rollback
                                    </button>
                                ` : ''}
                            </td>
                        </tr>
                    `;
                });

                if (html === '') {
                    html = `<tr><td colspan="13" style="text-align:center; padding:25px; color:#94a3b8;">No revision history records found.</td></tr>`;
                }
                tbody.innerHTML = html;
            }
        } catch (e) {
            console.error("PriceListManagementModule: Error loading history:", e);
        }
    },

    // 12. View Details & Audit Trail Modal
    viewRevisionDetails: async function(revId) {
        const modal = document.getElementById('plm_details_modal');
        if (!modal) return;
        modal.style.display = 'flex';

        const metaDiv = document.getElementById('plm_details_meta');
        const tbody = document.getElementById('plm_details_tbody');
        tbody.innerHTML = `<tr><td colspan="8" style="text-align:center; padding:20px;"><i class="fas fa-spinner fa-spin"></i> Loading details...</td></tr>`;

        try {
            const res = await fetch(`api/price_management.php?action=get_revision_details&company_id=${this.getCompanyId()}&revision_id=${revId}`);
            const data = await res.json();

            if (data.status === 'success') {
                const h = data.header || {};
                const items = data.items || [];

                document.getElementById('plm_details_title').innerHTML = `<i class="fas fa-history mr-1"></i> Revision Details: <b>${h.revision_no}</b> (${h.adjustment_type} - ${h.status})`;

                metaDiv.innerHTML = `
                    <div><b>Revision Date:</b> ${h.revision_date}</div>
                    <div><b>Effective Date:</b> ${h.effective_date}</div>
                    <div><b>Adjustment Method:</b> ${h.adjustment_method} (${h.adjustment_value})</div>
                    <div><b>Apply To:</b> ${h.apply_to}</div>
                    <div><b>Total Items Affected:</b> ${h.total_items_affected}</div>
                    <div><b>Updated By:</b> ${h.created_by}</div>
                    <div style="grid-column: 1 / -1;"><b>Remarks:</b> ${h.remarks || 'None'}</div>
                    ${h.status === 'Reversed' ? `<div style="grid-column: 1 / -1; color:#dc2626; font-weight:700;"><i class="fas fa-exclamation-triangle"></i> Reversed on ${h.reversed_at} by ${h.reversed_by}</div>` : ''}
                `;

                let html = '';
                items.forEach((it, idx) => {
                    const oldP = parseFloat(it.old_price || 0);
                    const newP = parseFloat(it.new_price || 0);
                    const adj = parseFloat(it.adjustment_value || 0);
                    const custDisplay = it.customer_name ? `<span style="color:#1d4ed8; font-weight:700;">${it.customer_name}</span>` : '<span style="color:#64748b;">(General Factory Rate)</span>';

                    html += `
                        <tr>
                            <td style="text-align:center; color:#64748b;">${idx + 1}</td>
                            <td style="font-weight:700;">${it.item_code}</td>
                            <td>${it.item_name}</td>
                            <td>${custDisplay}</td>
                            <td class="num-cell">${oldP.toFixed(2)}</td>
                            <td class="num-cell" style="font-weight:700; color:${adj >= 0 ? '#15803d' : '#dc2626'};">${adj >= 0 ? '+' : ''}${adj.toFixed(2)}</td>
                            <td class="plm-highlight-cell">${newP.toFixed(2)}</td>
                            <td style="text-align:center; font-size:10px; font-weight:700; color:${it.status === 'Applied' ? '#15803d' : '#dc2626'};">${it.status}</td>
                        </tr>
                    `;
                });

                if (html === '') {
                    html = `<tr><td colspan="8" style="text-align:center; padding:20px; color:#94a3b8;">No items attached to this revision.</td></tr>`;
                }
                tbody.innerHTML = html;
            }
        } catch (e) {
            console.error(e);
        }
    },

    // 13. Rollback Revision
    rollbackRevision: async function(revId, revNo) {
        const confirmMsg = `⚠️ ROLLBACK Revision "${revNo}"?\nAll item/tier & customer custom prices from this revision will be restored to previous rates.`;
        const adminPassword = typeof window.requestERPAdminPassword === 'function'
            ? await window.requestERPAdminPassword(confirmMsg)
            : prompt(`${confirmMsg}\n\nEnter Admin Password to confirm rollback:`);
        if (!adminPassword) return;

        try {
            const res = await fetch(`api/price_management.php?action=rollback_revision&company_id=${this.getCompanyId()}`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ revision_id: revId, admin_password: adminPassword })
            });
            const data = await res.json();

            if (data.status === 'success') {
                alert(`✓ SUCCESS:\n\n${data.message}`);
                this.loadHistory();
                this.loadGeneralPrices();
                this.loadCustomerPrices();
                this.calculatePreview();
            } else {
                alert(`✕ ERROR:\n\n${data.message || 'Rollback failed'}`);
            }
        } catch (e) {
            console.error(e);
            alert("Network error during revision rollback.");
        }
    },

    // 14. Print & Catalog Printing System
    openPrintModal: function() {
        const modal = document.getElementById('plm_print_dialog_modal');
        if (!modal) return;
        modal.style.display = 'flex';

        // Pre-fill active filters
        const isCustomerPaneActive = document.getElementById('plm_pane_customer')?.classList.contains('active');
        const activeTab = document.querySelector('.plm-tab-btn.active')?.getAttribute('data-tab') || (isCustomerPaneActive ? 'customer' : '');
        const priceTypeSelect = document.getElementById('plm_print_price_type');
        const brandSelect = document.getElementById('plm_print_brand_select');

        if (activeTab === 'customer') {
            if (priceTypeSelect) priceTypeSelect.value = 'customer';
            this.onPrintPriceTypeChange('customer');
            const activeCust = document.getElementById('plm_cust_list_filter')?.value;
            if (activeCust) {
                const cObj = (this.meta?.customers || []).find(c => String(c.id) === String(activeCust));
                this.selectCustomer('print', activeCust, encodeURIComponent(cObj?.name || ''), cObj?.code || '');
            } else {
                this.selectCustomer('print', '', '', '');
            }
            const activeBrand = document.getElementById('plm_cust_brand_filter')?.value;
            if (brandSelect && activeBrand) brandSelect.value = activeBrand;
        } else {
            const activeTier = (document.getElementById('plm_gen_tier_filter')?.value || 'General').toLowerCase();
            if (priceTypeSelect) {
                priceTypeSelect.value = activeTier === 'retailer' ? 'retailer' : (activeTier.includes('dealer') || activeTier.includes('wholesaler') ? 'dealer_wholesaler' : 'general');
            }
            this.onPrintPriceTypeChange(priceTypeSelect ? priceTypeSelect.value : 'general');
            const activeBrand = document.getElementById('plm_gen_brand_filter')?.value;
            if (brandSelect && activeBrand) brandSelect.value = activeBrand;
            const activeCat = document.getElementById('plm_gen_cat_filter')?.value;
            const catSelect = document.getElementById('plm_print_cat_select');
            if (catSelect && activeCat) catSelect.value = activeCat;
        }

        // Apply user-defined default checkbox selections:
        // Checked: S.No, Pcs/Carton, Size, Rate/Carton, Fitting Photo (Items Name & Rate locked checked)
        // Unchecked: Item Code, Brand, Notes/Terms, Live QR Code
        const colSno = document.getElementById('plm_col_sno');
        if (colSno) colSno.checked = true;
        const colCode = document.getElementById('plm_col_code');
        if (colCode) colCode.checked = false;
        const colBrand = document.getElementById('plm_col_brand');
        if (colBrand) colBrand.checked = false;
        const colSize = document.getElementById('plm_col_size');
        if (colSize) colSize.checked = true;
        const colCtn = document.getElementById('plm_col_ctn');
        if (colCtn) colCtn.checked = true;
        const colRateCtn = document.getElementById('plm_col_rate_ctn');
        if (colRateCtn) colRateCtn.checked = true;
        const colImg = document.getElementById('plm_col_image');
        if (colImg) colImg.checked = true;
        const colNotes = document.getElementById('plm_col_notes');
        if (colNotes) colNotes.checked = false;
        const colQr = document.getElementById('plm_print_qr_code');
        if (colQr) colQr.checked = false;

        const dateInp = document.getElementById('plm_print_date');
        if (dateInp && !dateInp.value) dateInp.value = new Date().toISOString().split('T')[0];

        this.populatePrintMatrixBrands();
        this.onPrintFormatChange(document.getElementById('plm_print_format')?.value || 'catalog');
        this.refreshPrintAssetStatus();
    },

    classifyPrintItemKind: function(obj = {}) {
        const catType = String(obj.category_type || '').toUpperCase();
        const catName = String(obj.category_name || obj.cat_name || '').toUpperCase();
        const brandName = String(obj.brand_name || '').toUpperCase();
        const itemName = String(obj.name || obj.item_name || '').toUpperCase();
        const fittingType = String(obj.fitting_type || '').toUpperCase();

        if (catType.includes('RAW') || catName.includes('RAW') || brandName.includes('RAW')) {
            return 'raw';
        }
        if (
            fittingType !== '' ||
            catType.includes('FITTING') ||
            catName.includes('FITTING') ||
            brandName.includes('FITTING') ||
            /\b(ELBOW|TEE|SOCKET|WYE|TRAP|CAP|BEND|UNION|COUPLER|NIPPLE|VALVE|BUSH|REDUCER|MANHOLE|MAINHOLE|MAIN\s*HOLE|PLUG|FLANGE|CLIP)\b/.test(itemName)
        ) {
            return 'fitting';
        }
        if (
            catType.includes('PIPE') ||
            catName.includes('PIPE') ||
            itemName.includes('PIPE') ||
            itemName.includes('CONDUIT') ||
            /\bCLASS\s*[A-E]\b/i.test(itemName)
        ) {
            return 'pipe';
        }
        return 'other';
    },

    filterPrintModalDropdowns: function(format) {
        const targetKind = format === 'catalog' ? 'fitting' : ((format === 'pipe_size_list' || format === 'class_matrix') ? 'pipe' : 'all');
        const allItems = this.meta?.items || [];
        const allBrands = this.meta?.brands || [];
        const allCats = this.meta?.categories || [];

        const brandKinds = {};
        const catKinds = {};
        allItems.forEach(it => {
            const k = this.classifyPrintItemKind(it);
            if (it.brand_id) {
                const bid = String(it.brand_id);
                if (!brandKinds[bid]) brandKinds[bid] = new Set();
                brandKinds[bid].add(k);
            }
            if (it.category_id) {
                const cid = String(it.category_id);
                if (!catKinds[cid]) catKinds[cid] = new Set();
                catKinds[cid].add(k);
            }
        });

        const filteredBrands = allBrands.filter(b => {
            const bUp = String(b.name || '').toUpperCase();
            if (bUp.includes('RAW')) return false;
            if (targetKind === 'all') return true;
            const kSet = brandKinds[String(b.id)];
            if (kSet && kSet.size > 0) return kSet.has(targetKind);
            if (targetKind === 'fitting') return bUp.includes('FITTING');
            if (targetKind === 'pipe') return !bUp.includes('FITTING');
            return true;
        });

        const filteredCats = allCats.filter(c => {
            const cUp = String(c.name || '').toUpperCase();
            const ctUp = String(c.category_type || '').toUpperCase();
            if (cUp.includes('RAW') || ctUp.includes('RAW')) return false;
            if (targetKind === 'all') return true;
            const kSet = catKinds[String(c.id)];
            if (kSet && kSet.size > 0) return kSet.has(targetKind);
            if (targetKind === 'fitting') return cUp.includes('FITTING') || ctUp.includes('FITTING');
            if (targetKind === 'pipe') return cUp.includes('PIPE') || ctUp.includes('PIPE');
            return true;
        });

        const bSel = document.getElementById('plm_print_brand_select');
        if (bSel) {
            const prevB = bSel.value;
            const listB = filteredBrands.length > 0 ? filteredBrands : allBrands;
            bSel.innerHTML = `<option value="">All Brands</option>` + listB.map(b => `<option value="${b.id}">${b.name}</option>`).join('');
            bSel.value = listB.some(b => String(b.id) === String(prevB)) ? prevB : '';
        }

        const cSel = document.getElementById('plm_print_cat_select');
        if (cSel) {
            const prevC = cSel.value;
            const listC = filteredCats.length > 0 ? filteredCats : allCats;
            cSel.innerHTML = `<option value="">All Categories</option>` + listC.map(c => `<option value="${c.id}">${c.name}</option>`).join('');
            cSel.value = listC.some(c => String(c.id) === String(prevC)) ? prevC : '';
        }

        return filteredBrands;
    },

    populatePrintMatrixBrands: function(brandsOverride = null) {
        const box = document.getElementById('plm_matrix_brands_box');
        if (!box) return;
        const brands = brandsOverride || this.meta?.brands || [];
        if (brands.length === 0) {
            box.innerHTML = `<span style="color:#94a3b8; font-size:10.5px;">No brands found</span>`;
            return;
        }
        const selectedBrandFilter = document.getElementById('plm_print_brand_select')?.value || '';
        // Preserve already checked ids if user toggled in current modal session
        const prevChecked = new Set();
        const hadExisting = box.querySelectorAll('.plm-matrix-brand-cb').length > 0;
        if (hadExisting) {
            box.querySelectorAll('.plm-matrix-brand-cb:checked').forEach(cb => prevChecked.add(String(cb.value)));
        }

        let html = '';
        brands.forEach(b => {
            const bName = String(b.name || '');
            const bUpper = bName.toUpperCase();
            const isChecked = hadExisting
                ? prevChecked.has(String(b.id))
                : (!bUpper.includes('RAW MATERIAL') && String(b.id) !== String(selectedBrandFilter));
            html += `
                <label style="display:flex; align-items:center; gap:6px; cursor:pointer; color:#1e293b; font-weight:600; font-size:10.5px; margin:0; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;" title="${bName}">
                    <input type="checkbox" class="plm-matrix-brand-cb" value="${b.id}" data-brand-name="${bName}" ${isChecked ? 'checked' : ''}>
                    <span>${bName}</span>
                </label>
            `;
        });
        box.innerHTML = html;
    },

    togglePrintMatrixBrands: function(checked) {
        document.querySelectorAll('#plm_matrix_brands_box .plm-matrix-brand-cb').forEach(cb => {
            cb.checked = !!checked;
        });
    },

    onPrintFormatChange: function(format) {
        const imgRow = document.getElementById('plm_print_image_toggle_row');
        if (imgRow) imgRow.style.display = format === 'catalog' ? 'flex' : 'none';
        const colsBox = document.getElementById('plm_print_columns_box');
        if (colsBox) colsBox.style.display = (format === 'class_matrix' || format === 'pipe_size_list') ? 'none' : 'block';
        const matrixBox = document.getElementById('plm_print_matrix_options');
        if (matrixBox) matrixBox.style.display = format === 'class_matrix' ? 'flex' : 'none';

        const filteredBrands = this.filterPrintModalDropdowns(format);
        if (format === 'class_matrix') {
            this.populatePrintMatrixBrands(filteredBrands);
        }

        const bannerSel = document.getElementById('plm_print_banner_style');
        if (bannerSel && !bannerSel.dataset.userPicked) {
            bannerSel.value = (format === 'class_matrix' || format === 'pipe_size_list') ? 'pipes' : (format === 'catalog' ? 'fittings' : 'pipes_fittings');
        }
        const titleInput = document.getElementById('plm_print_title_suffix');
        if (titleInput && !titleInput.dataset.userEdited) {
            this.syncDefaultPrintTitle();
        }
        this.refreshPrintAssetStatus();
    },

    onPrintBrandChange: function(sel) {
        const titleInput = document.getElementById('plm_print_title_suffix');
        if (!titleInput) return;
        const brandVal = sel ? sel.value : '';
        const brandName = (sel && brandVal && sel.selectedIndex >= 0) ? sel.options[sel.selectedIndex].text.trim() : '';
        titleInput.dataset.userEdited = '';
        if (brandName) {
            titleInput.value = brandName;
        } else {
            this.syncDefaultPrintTitle();
        }
    },

    onPrintBannerChange: function(sel) {
        if (sel) sel.dataset.userPicked = '1';
        const titleInput = document.getElementById('plm_print_title_suffix');
        if (titleInput && !titleInput.dataset.userEdited) {
            const brandVal = document.getElementById('plm_print_brand_select')?.value || '';
            if (!brandVal) this.syncDefaultPrintTitle();
        }
        this.refreshPrintAssetStatus();
    },

    onHeaderModeToggle: function(source) {
        const sysCb = document.getElementById('plm_print_use_sys_header');
        const custCb = document.getElementById('plm_print_use_custom_header');
        if (!sysCb || !custCb) return;
        if (source === 'custom' && custCb.checked) {
            if (!this.meta?.print_assets?.custom_header) {
                custCb.checked = false;
                alert('Pehle "Upload Header" button se apna designed header image upload karein.');
                return;
            }
            sysCb.checked = false;
        } else if (source === 'sys' && sysCb.checked) {
            custCb.checked = false;
        }
    },

    refreshPrintAssetStatus: function() {
        const assets = this.meta?.print_assets || {};
        const bannerKey = document.getElementById('plm_print_banner_style')?.value || 'pipes_fittings';
        const bannerResetBtn = document.getElementById('plm_banner_reset_btn');
        if (bannerResetBtn) {
            bannerResetBtn.style.display = (bannerKey !== 'none' && assets[bannerKey]) ? 'inline-flex' : 'none';
        }
        const bannerUploadBtn = document.getElementById('plm_banner_upload_btn');
        if (bannerUploadBtn) {
            bannerUploadBtn.style.display = bannerKey === 'none' ? 'none' : 'inline-flex';
            bannerUploadBtn.innerHTML = assets[bannerKey]
                ? '<i class="fas fa-check-circle mr-1"></i> Change'
                : '<i class="fas fa-upload mr-1"></i> Upload';
        }

        const custBadge = document.getElementById('plm_custom_hdr_badge');
        const custResetBtn = document.getElementById('plm_custom_hdr_reset_btn');
        const custCb = document.getElementById('plm_print_use_custom_header');
        const hasCustHdr = !!assets.custom_header;
        if (custBadge) {
            custBadge.textContent = hasCustHdr ? '✓ Saved' : 'Not Uploaded';
            custBadge.style.color = hasCustHdr ? '#15803d' : '#64748b';
        }
        if (custResetBtn) custResetBtn.style.display = hasCustHdr ? 'inline-flex' : 'none';
        if (custCb && !hasCustHdr) custCb.checked = false;
    },

    handlePrintAssetUpload: function(targetType, fileInput) {
        const file = fileInput?.files?.[0];
        if (!file) return;
        const assetKey = targetType === 'custom_header'
            ? 'custom_header'
            : (document.getElementById('plm_print_banner_style')?.value || 'pipes_fittings');
        if (assetKey === 'none') {
            alert('Pehle Header Banner mein Pipes, Fittings, ya Pipes & Fittings select karein.');
            fileInput.value = '';
            return;
        }

        const reader = new FileReader();
        reader.onload = async (ev) => {
            const img = new Image();
            img.onload = async () => {
                // Resize cleanly only if oversized (>1400px), preserving PNG transparency
                let dataUrl = ev.target.result;
                if (img.width > 1400) {
                    const scale = 1400 / img.width;
                    const canvas = document.createElement('canvas');
                    canvas.width = 1400;
                    canvas.height = Math.round(img.height * scale);
                    const ctx = canvas.getContext('2d');
                    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
                    dataUrl = canvas.toDataURL('image/png');
                }
                try {
                    const res = await fetch(`api/price_management.php?action=save_print_asset&company_id=${this.getCompanyId()}`, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ company_id: this.getCompanyId(), asset_key: assetKey, image_data: dataUrl })
                    });
                    const data = await res.json();
                    if (data.status === 'success') {
                        if (!this.meta) this.meta = {};
                        if (!this.meta.print_assets) this.meta.print_assets = {};
                        this.meta.print_assets[assetKey] = dataUrl;
                        if (assetKey === 'custom_header') {
                            const sysCb = document.getElementById('plm_print_use_sys_header');
                            const custCb = document.getElementById('plm_print_use_custom_header');
                            if (custCb) custCb.checked = true;
                            if (sysCb) sysCb.checked = false;
                        }
                        this.refreshPrintAssetStatus();
                        alert('✓ ' + (data.message || 'Saved permanently!'));
                    } else {
                        alert('✕ Error: ' + (data.message || 'Upload failed'));
                    }
                } catch (e) {
                    alert('Network error while saving image.');
                } finally {
                    fileInput.value = '';
                }
            };
            img.src = ev.target.result;
        };
        reader.readAsDataURL(file);
    },

    resetPrintAsset: async function(targetType) {
        const assetKey = targetType === 'custom_header'
            ? 'custom_header'
            : (document.getElementById('plm_print_banner_style')?.value || 'pipes_fittings');
        if (!confirm('Kya aap is uploaded image ko hata kar default par wapas rakhna chahte hain?')) return;
        try {
            const res = await fetch(`api/price_management.php?action=reset_print_asset&company_id=${this.getCompanyId()}`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ company_id: this.getCompanyId(), asset_key: assetKey })
            });
            const data = await res.json();
            if (data.status === 'success') {
                if (this.meta?.print_assets) delete this.meta.print_assets[assetKey];
                if (assetKey === 'custom_header') {
                    const sysCb = document.getElementById('plm_print_use_sys_header');
                    const custCb = document.getElementById('plm_print_use_custom_header');
                    if (custCb) custCb.checked = false;
                    if (sysCb) sysCb.checked = true;
                }
                this.refreshPrintAssetStatus();
            }
        } catch (e) {
            alert('Network error while resetting image.');
        }
    },

    syncDefaultPrintTitle: function() {
        const titleInput = document.getElementById('plm_print_title_suffix');
        const brandSel = document.getElementById('plm_print_brand_select');
        const bannerStyle = document.getElementById('plm_print_banner_style')?.value || 'pipes_fittings';
        if (!titleInput || titleInput.dataset.userEdited) return;
        if (brandSel && brandSel.value && brandSel.selectedIndex >= 0) {
            titleInput.value = brandSel.options[brandSel.selectedIndex].text.trim();
            return;
        }
        if (bannerStyle === 'fittings') titleInput.value = 'FITTING';
        else if (bannerStyle === 'pipes') titleInput.value = 'PIPES';
        else titleInput.value = '';
    },

    parsePipeSizeInches: function(rawSize, itemName) {
        const extract = (str) => {
            if (!str) return null;
            const s = String(str).trim();
            // Mixed fraction like 1-1/4" or 1 1/4" or 2-1/2"
            let m = s.match(/(\d+)\s*[-\s]\s*(\d+)\s*\/\s*(\d+)/);
            if (m) {
                const whole = parseFloat(m[1]), num = parseFloat(m[2]), den = parseFloat(m[3]);
                if (den > 0) return { val: whole + (num / den), label: `${m[1]}-${m[2]}/${m[3]}"` };
            }
            // Fraction like 3/4"
            m = s.match(/(\d+)\s*\/\s*(\d+)/);
            if (m) {
                const num = parseFloat(m[1]), den = parseFloat(m[2]);
                if (den > 0) return { val: num / den, label: `${m[1]}/${m[2]}"` };
            }
            // Decimal/integer before quote e.g. 2.5" or 10" or 2"X13'
            m = s.match(/(\d+(?:\.\d+)?)\s*(?:"|in|inch)/i);
            if (m) {
                const n = parseFloat(m[1]);
                return { val: n, label: `${m[1]}"` };
            }
            // mm e.g. 108mm
            m = s.match(/(\d+(?:\.\d+)?)\s*mm/i);
            if (m) {
                const mm = parseFloat(m[1]);
                return { val: mm / 25.4, label: `${m[1]}mm` };
            }
            // Standalone number in raw size field
            m = s.match(/^(\d+(?:\.\d+)?)$/);
            if (m) {
                const n = parseFloat(m[1]);
                return { val: n, label: `${m[1]}"` };
            }
            return null;
        };
        return extract(rawSize) || extract(itemName) || { val: 9999, label: rawSize || '-' };
    },

    parsePipeClassLabel: function(rawClass, itemName) {
        const check = (txt) => {
            if (!txt) return null;
            const t = String(txt).trim();
            if (!t || t === '-' || t.toLowerCase() === 'none') return null;
            const m = t.match(/\b(?:class\s*([a-z0-9]+)|([a-z0-9]+)\s*class)\b/i);
            if (m) {
                const letter = (m[1] || m[2]).toUpperCase();
                return { key: letter, label: `Class ${letter}` };
            }
            if (/^[A-Z0-9]{1,4}$/i.test(t) && t.length <= 3) {
                const u = t.toUpperCase();
                return { key: u, label: `Class ${u}` };
            }
            return null;
        };
        return check(rawClass) || check(itemName);
    },

    computePipeFeetMeterRates: function(item) {
        const rate = parseFloat(item.custom_price !== undefined ? item.custom_price : (item.selling_price || 0));
        if (!rate || rate <= 0) return null;

        const nameStr = String(item.item_name || item.name || '');

        // Weight in KG
        let weightKg = parseFloat(item.unit_weight || 0);
        if (!(weightKg > 0)) weightKg = parseFloat(item.qty_per_piece || 0);
        if (!(weightKg > 0)) {
            const wm = nameStr.match(/(\d+(?:\.\d+)?)\s*KG\b/i);
            if (wm) weightKg = parseFloat(wm[1]);
        }

        // Length in Feet
        let lengthVal = parseFloat(item.pipe_length || item.length || 0);
        if (lengthVal > 0) {
            const lUnit = String(item.length_unit || 'Feet').toLowerCase();
            if (lUnit.includes('meter')) lengthVal = lengthVal * 3.28084;
        } else {
            const lm = nameStr.match(/[xX×]\s*(\d+(?:\.\d+)?)\s*(?:'|ft|feet)/i);
            if (lm) lengthVal = parseFloat(lm[1]);
        }

        const billing = String(item.billing_mode || 'By Weight').toLowerCase();
        let perFeet = 0;
        let perLength = 0;
        if (billing.includes('piece')) {
            perLength = rate;
            if (lengthVal > 0) perFeet = rate / lengthVal;
        } else if (billing.includes('length')) {
            const lUnit = String(item.length_unit || 'Feet').toLowerCase();
            perFeet = lUnit.includes('meter') ? (rate / 3.28084) : rate;
            perLength = lengthVal > 0 ? (perFeet * lengthVal) : rate;
        } else {
            // Default: By Weight (Selling rate is Per KG)
            if (weightKg > 0) {
                perLength = weightKg * rate;
                if (lengthVal > 0) perFeet = perLength / lengthVal;
            }
        }

        if (!(perFeet > 0) && !(perLength > 0)) return null;
        return {
            perFeet: perFeet,
            perMeter: perFeet * 3.28084,
            perKg: rate,
            weightKg: weightKg,
            lengthFt: lengthVal,
            perLength: perLength
        };
    },

    getBannerAssetUrl: function(style) {
        if (style === 'none') return '';
        const saved = this.meta?.print_assets?.[style];
        if (saved) return saved;
        if (style === 'fittings') return 'assets/images/banner_fittings.png?v=35';
        if (style === 'pipes') return 'assets/images/banner_pipes.png?v=35';
        if (style === 'pipes_fittings') return 'assets/images/banner_pipes_fittings.png?v=35';
        return '';
    },

    buildPvcStandardsHtml: function() {
        const badge = (txt, bg, fg, sub = '') => `
            <span style="display:inline-flex; flex-direction:column; align-items:center; justify-content:center; background:${bg}; color:${fg}; border:1px solid rgba(15,23,42,0.22); border-radius:3px; padding:1px 5px; line-height:1; min-width:30px; box-shadow:0 1px 1px rgba(0,0,0,0.08);">
                <span style="font-size:7.5px; font-weight:900; letter-spacing:0.2px;">${txt}</span>
                ${sub ? `<span style="font-size:5.5px; font-weight:700; opacity:0.9;">${sub}</span>` : ''}
            </span>`;
        return `
            <div style="margin-top:4px; display:flex; align-items:center; gap:5px; flex-wrap:wrap;">
                <span style="font-size:7px; font-weight:800; color:#475569; text-transform:uppercase; letter-spacing:0.2px;">Manufactured According To:</span>
                ${badge('PSQCA', '#15803d', '#ffffff', 'PAKISTAN')}
                ${badge('ISO', '#1d4ed8', '#ffffff', '9001')}
                ${badge('DIN', '#0369a1', '#ffffff', '8061/62')}
                ${badge('ASTM', '#334155', '#ffffff', 'D-1785')}
                ${badge('BS', '#1e293b', '#ffffff', '3505')}
            </div>`;
    },

    buildExecutiveHeaderHtml: function(opts = {}) {
        const co = this.meta?.company || {};
        const compName = opts.compName || co.name || 'SOFTIFYX ERP';
        const compDeals = opts.compDeals !== undefined ? opts.compDeals : (co.deals_in || '');
        const compLogo = opts.compLogo !== undefined ? opts.compLogo : (co.logo_data || '');
        const displayDate = opts.displayDate || '';
        const titlePrefix = (opts.titleSuffix || '').trim();
        const pillText = titlePrefix ? `${titlePrefix} Price List` : 'Price List';
        const bannerStyle = opts.bannerStyle || 'pipes_fittings';
        const bannerUrl = this.getBannerAssetUrl(bannerStyle);
        const showStandards = opts.showStandards !== undefined ? !!opts.showStandards : true;
        const useSysHeader = opts.useSysHeader !== undefined ? !!opts.useSysHeader : true;
        const useCustomHeader = !!opts.useCustomHeader;
        const customHeaderImg = this.meta?.print_assets?.custom_header || '';

        const pillBarHtml = `
            <div style="position:relative; display:flex; align-items:center; justify-content:center; height:32px; margin-top:${(!useSysHeader && !useCustomHeader) ? '2px' : '-4px'}; z-index:5;">
                <div style="position:absolute; left:0; right:0; top:50%; height:2px; background:#334155; z-index:1;"></div>
                <div style="position:relative; z-index:2; background:#334155; color:#ffffff; font-size:16px; font-weight:900; font-style:italic; padding:4px 36px; border-radius:20px; border:2px solid #ffffff; box-shadow:0 2px 6px rgba(0,0,0,0.22); white-space:nowrap; letter-spacing:0.5px;">${pillText}</div>
                <div style="position:absolute; right:4px; z-index:2; background:#ea580c; color:#ffffff; font-size:11px; font-weight:800; padding:3px 14px; border-radius:14px; border:2px solid #ffffff; box-shadow:0 1px 4px rgba(0,0,0,0.18);">Date : ${displayDate}</div>
            </div>`;

        if (useCustomHeader && customHeaderImg) {
            return `
                <div class="exec-hdr-wrap" style="position:relative; margin-bottom:8px; background:#ffffff; font-family:Arial, Helvetica, sans-serif;">
                    <div style="width:100%; overflow:hidden; margin-bottom:2px;">
                        <img src="${customHeaderImg}" style="width:100%; height:auto; max-height:190px; object-fit:fill; display:block;">
                    </div>
                    ${pillBarHtml}
                </div>`;
        }

        if (!useSysHeader) {
            return `<div class="exec-hdr-wrap" style="position:relative; margin-bottom:8px; background:#ffffff; font-family:Arial, Helvetica, sans-serif;">${pillBarHtml}</div>`;
        }

        return `
            <div class="exec-hdr-wrap" style="position:relative; margin-bottom:8px; background:#ffffff; font-family:Arial, Helvetica, sans-serif;">
                <!-- Top Brand & Clean Product Photo + Curved Orange/Charcoal Wave -->
                <div style="position:relative; display:flex; justify-content:space-between; align-items:center; min-height:92px; overflow:hidden; background:#ffffff; border-radius:4px 4px 0 0; padding:6px 10px 18px 8px;">
                    <div style="display:flex; align-items:center; gap:12px; max-width:${bannerUrl ? '62%' : '100%'}; position:relative; z-index:3;">
                        ${compLogo
                            ? `<img src="${compLogo}" style="max-height:64px; max-width:110px; object-fit:contain; flex-shrink:0;">`
                            : `<div style="width:52px; height:52px; background:linear-gradient(135deg,#ea580c,#334155); color:#ffffff; border-radius:10px; font-size:26px; font-weight:900; display:flex; align-items:center; justify-content:center; flex-shrink:0;">${compName ? compName.charAt(0) : 'S'}</div>`}
                        <div style="border-left:2.5px solid #475569; padding-left:10px;">
                            <div style="font-size:22px; font-weight:900; color:#1e293b; text-transform:uppercase; line-height:1.02; letter-spacing:0.4px; border-bottom:3px solid #ea580c; padding-bottom:2px; display:inline-block;">${compName}</div>
                            ${compDeals ? `<div style="font-size:11px; font-weight:900; color:#1e293b; text-transform:uppercase; letter-spacing:0.5px; margin-top:3px;">${compDeals}</div>` : ''}
                            ${showStandards ? this.buildPvcStandardsHtml() : ''}
                        </div>
                    </div>
                    ${bannerUrl ? `
                        <div style="position:relative; z-index:3; display:flex; align-items:center; justify-content:flex-end; flex-shrink:0;">
                            <img src="${bannerUrl}" style="max-height:86px; max-width:270px; object-fit:contain; display:block;">
                        </div>
                    ` : ''}
                    <!-- Curved Orange & Dark Wave along bottom of header -->
                    <svg viewBox="0 0 1000 42" preserveAspectRatio="none" style="position:absolute; left:0; bottom:0; width:100%; height:24px; z-index:4; pointer-events:none;">
                        <path d="M0,18 Q280,44 650,24 T1000,14 L1000,42 L0,42 Z" fill="#ffffff"/>
                        <path d="M0,6 Q290,38 660,18 T1000,6 L1000,15 Q660,26 290,42 Q120,30 0,16 Z" fill="#ea580c"/>
                        <path d="M0,16 Q290,42 660,22 T1000,13 L1000,19 Q660,29 290,45 Q120,34 0,21 Z" fill="#334155"/>
                    </svg>
                </div>

                ${pillBarHtml}
            </div>
        `;
    },

    buildExecutiveFooterHtml: function(opts = {}) {
        const co = this.meta?.company || {};
        const compName = opts.compName || co.name || 'SOFTIFYX ERP';
        const compDeals = opts.compDeals !== undefined ? opts.compDeals : (co.deals_in || '');
        const compAddr = opts.compAddr !== undefined ? opts.compAddr : (co.address || '');
        const compPhone = opts.compPhone !== undefined ? opts.compPhone : (co.phone || '');
        const cleanPhone = String(compPhone || '').replace(/^Tel:\s*/i, '').trim();

        return `
            <div style="position:relative; margin-top:10px; min-height:46px; border-radius:4px; overflow:hidden; background:#1e293b; color:#ffffff; display:flex; align-items:center; justify-content:space-between; padding:8px 14px; border-top:3px solid #ea580c; font-family:Arial, Helvetica, sans-serif;">
                <svg viewBox="0 0 1000 100" preserveAspectRatio="none" style="position:absolute; right:0; top:0; width:34%; height:100%; z-index:1; pointer-events:none;">
                    <path d="M120,0 L1000,0 L1000,100 L0,100 Q45,35 120,0 Z" fill="#ea580c"/>
                </svg>
                <div style="position:relative; z-index:2; display:flex; align-items:center; gap:14px; flex:1; min-width:0; padding-right:16px;">
                    ${compAddr ? `
                        <div style="display:flex; align-items:center; gap:7px; min-width:0;">
                            <span style="width:22px; height:22px; border-radius:50%; background:#ea580c; color:#ffffff; display:inline-flex; align-items:center; justify-content:center; font-size:11px; font-weight:900; flex-shrink:0;">&#9906;</span>
                            <span style="font-size:10px; font-weight:700; color:#f8fafc; line-height:1.25;">${compAddr}</span>
                        </div>
                    ` : ''}
                    ${cleanPhone ? `
                        <div style="display:flex; align-items:center; gap:7px; white-space:nowrap; flex-shrink:0; border-left:2px solid #ea580c; padding-left:12px;">
                            <span style="width:22px; height:22px; border-radius:50%; background:#ea580c; color:#ffffff; display:inline-flex; align-items:center; justify-content:center; font-size:11px; font-weight:900; flex-shrink:0;">&#9742;</span>
                            <span style="font-size:12px; font-weight:900; color:#ffffff; letter-spacing:0.3px;">${cleanPhone}</span>
                        </div>
                    ` : ''}
                </div>
                <div style="position:relative; z-index:2; text-align:right; flex-shrink:0; max-width:27%; padding-left:10px;">
                    <div style="font-size:12.5px; font-weight:900; font-style:italic; color:#ffffff; text-transform:uppercase; line-height:1.1; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${compName}</div>
                    ${compDeals ? `<div style="font-size:8.5px; font-weight:700; color:#fff7ed; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; margin-top:2px;">${compDeals}</div>` : ''}
                </div>
            </div>
        `;
    },

    buildPipeSizeGroupedHtml: function(items, opts = {}) {
        const compName = opts.compName || 'SOFTIFYX ERP';
        const compDeals = opts.compDeals || '';
        const compAddr = opts.compAddr || '';
        const compPhone = opts.compPhone || '';
        const compLogo = opts.compLogo || '';
        const displayDate = opts.displayDate || '';
        const titleSuffix = opts.titleSuffix || '';
        const bannerStyle = opts.bannerStyle || 'pipes';
        const showStandards = opts.showStandards !== undefined ? !!opts.showStandards : true;
        const useSysHeader = opts.useSysHeader !== undefined ? !!opts.useSysHeader : true;
        const useCustomHeader = !!opts.useCustomHeader;
        const qrBoxHtml = opts.qrBoxHtml || '';
        const customerName = opts.customerName || '';

        // Group items by Brand first so multi-brand prints get separate titled tables, or single brand gets 1 clean table
        const brandMap = {};
        (items || []).forEach(it => {
            const bName = (it.brand_name || 'U-PVC PIPE').trim();
            if (!brandMap[bName]) brandMap[bName] = [];
            brandMap[bName].push(it);
        });

        const fmtInt = (v) => (v > 0 ? Math.round(v).toLocaleString('en-US') : '-');
        const fmtRateKg = (v) => {
            const n = parseFloat(v || 0);
            if (!(n > 0)) return '-';
            if (opts.roundRates) return Math.round(n).toLocaleString('en-US');
            return (Math.abs(n % 1) < 0.005) ? Math.round(n).toLocaleString('en-US') : n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
        };

        let tablesHtml = '';
        Object.keys(brandMap).sort().forEach(brandName => {
            const bItems = brandMap[brandName];
            const sizeGroups = {};
            bItems.forEach(it => {
                const nameStr = String(it.item_name || it.name || '');
                const szInfo = this.parsePipeSizeInches(it.size, nameStr);
                const key = szInfo.label || '-';
                if (!sizeGroups[key]) sizeGroups[key] = { val: szInfo.val, label: key, rows: [] };

                const calc = this.computePipeFeetMeterRates(it);
                const rawRate = parseFloat(it.custom_price !== undefined ? it.custom_price : (it.selling_price || 0));
                let wt = calc?.weightKg || parseFloat(it.unit_weight || it.qty_per_piece || 0);
                if (!(wt > 0)) {
                    const wm = nameStr.match(/(\d+(?:\.\d+)?)\s*KG\b/i);
                    if (wm) wt = parseFloat(wm[1]);
                }

                // Clean Description: strip leading size/length (e.g. 2"X13') and trailing weight (e.g. 2.5 KG)
                let desc = nameStr
                    .replace(/^\s*\d+(?:\.\d+)?(?:\s*[-\s]\s*\d+\/\d+)?\s*(?:"|in|inch)?\s*(?:[xX×]\s*\d+(?:\.\d+)?\s*(?:'|ft|feet|m|mm)?)?\s*/i, '')
                    .replace(/\s*\d+(?:\.\d+)?\s*KG\b\s*$/i, '')
                    .replace(/[-–]\s*$/, '')
                    .trim();
                if (!desc) desc = nameStr;

                sizeGroups[key].rows.push({
                    desc,
                    weightKg: wt,
                    rateKg: calc ? calc.perKg : rawRate,
                    rateFeet: calc ? calc.perFeet : 0,
                    rateLength: calc ? calc.perLength : (wt > 0 && rawRate > 0 ? wt * rawRate : rawRate)
                });
            });

            const sortedGroups = Object.values(sizeGroups).sort((a, b) => (a.val - b.val) || a.label.localeCompare(b.label));
            let sno = 1;
            let tbodyHtml = '';

            sortedGroups.forEach(grp => {
                grp.rows.sort((a, b) => (a.weightKg - b.weightKg) || a.desc.localeCompare(b.desc));
                const rowSpan = grp.rows.length;
                grp.rows.forEach((r, idx) => {
                    const wtHtml = r.weightKg > 0
                        ? `<span style="white-space:nowrap; font-weight:800; color:#0f172a;">${r.weightKg.toFixed(1)} &nbsp; Kg</span>`
                        : '';
                    tbodyHtml += `
                        <tr style="border-bottom:1px solid #0f172a;">
                            <td style="text-align:center; font-weight:700; padding:4px 6px; border:1px solid #0f172a;">${sno++}</td>
                            ${idx === 0 ? `<td rowspan="${rowSpan}" style="text-align:center; vertical-align:middle; font-size:15px; font-weight:900; color:#0f172a; border:1px solid #0f172a; background:#ffffff;">${grp.label}</td>` : ''}
                            <td style="padding:4px 8px; border:1px solid #0f172a; font-weight:700; color:#0f172a;">
                                <div style="display:flex; justify-content:space-between; align-items:center; gap:10px;">
                                    <span>${r.desc}</span>
                                    ${wtHtml}
                                </div>
                            </td>
                            <td style="text-align:right; font-weight:800; padding:4px 8px; border:1px solid #0f172a; color:#0f172a;">${fmtRateKg(r.rateKg)}</td>
                            <td style="text-align:right; font-weight:800; padding:4px 8px; border:1px solid #0f172a; color:#0f172a;">${fmtInt(r.rateFeet)}</td>
                            <td style="text-align:right; font-weight:800; padding:4px 8px; border:1px solid #0f172a; color:#0f172a;">${fmtInt(r.rateLength)}</td>
                        </tr>`;
                });
            });

            tablesHtml += `
                <table style="width:100%; border-collapse:collapse; border:1.5px solid #0f172a; margin-bottom:10px; font-size:11px;">
                    <thead>
                        <tr>
                            <th colspan="6" style="background:#f4b183; color:#0f172a; font-size:14.5px; font-weight:900; font-style:italic; text-align:center; padding:5px 8px; border:1.5px solid #0f172a; letter-spacing:0.4px;">
                                ${brandName.toUpperCase()} U-PVC PIPE AS PER (BS 3505)
                            </th>
                        </tr>
                        <tr style="background:#ffffff; color:#0f172a; font-weight:900; font-size:11px;">
                            <th style="width:42px; text-align:center; padding:5px 4px; border:1px solid #0f172a;">S.No</th>
                            <th style="width:74px; text-align:center; padding:5px 4px; border:1px solid #0f172a;">Size Inch</th>
                            <th style="text-align:center; padding:5px 8px; border:1px solid #0f172a;">Description</th>
                            <th style="width:92px; text-align:right; padding:5px 8px; border:1px solid #0f172a;">Rate Per Kg</th>
                            <th style="width:96px; text-align:right; padding:5px 8px; border:1px solid #0f172a;">Rate Per Feet</th>
                            <th style="width:108px; text-align:right; padding:5px 8px; border:1px solid #0f172a;">Rate Per Length</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${tbodyHtml}
                    </tbody>
                </table>`;
        });

        const headerHtml = this.buildExecutiveHeaderHtml({
            compName, compDeals, compLogo, displayDate, titleSuffix, bannerStyle,
            showStandards, useSysHeader, useCustomHeader
        });
        const footerHtml = this.buildExecutiveFooterHtml({ compName, compDeals, compAddr, compPhone });
        const custSubheader = customerName ? `<div style="font-size:11.5px; font-weight:700; color:#1e293b; margin-bottom:6px; background:#f8fafc; padding:4px 8px; border:1px solid #cbd5e1; border-radius:4px;">Customer: <span style="color:#ea580c;">${customerName}</span></div>` : '';

        return `
            <div style="min-height:272mm; display:flex; flex-direction:column;">
                <div style="flex:1;">
                    ${headerHtml}
                    ${custSubheader}
                    ${tablesHtml}
                </div>
                <div style="margin-top:auto; padding-top:8px;">
                    <div style="display:flex; justify-content:space-between; align-items:center; border-top:1px solid #cbd5e1; padding-top:6px;">
                        <div style="font-size:10px; font-style:italic; font-weight:700; color:#0f172a;">1. All Prices are subject to change without prior Notice</div>
                        ${qrBoxHtml}
                    </div>
                    ${footerHtml}
                </div>
            </div>`;
    },

    buildClassMatrixSheetHtml: function(items, opts) {
        const matrixHeading = (opts.matrixHeading || '').trim() || 'BSS-3505';
        const matrixTerms = (opts.matrixTerms || '').trim() || 'Rates are Ex-Factory | Subject to change whenever market rates change.';
        const checkedBrandIds = opts.checkedBrandIds || [];
        const tierBadge = opts.tierBadge || 'General Rate List';
        const brandId = opts.brandId || '';
        const catId = opts.catId || '';
        const compName = opts.compName || 'SOFTIFYX ERP';
        const compAddr = opts.compAddr || '';
        const compPhone = opts.compPhone || '';
        const compLogo = opts.compLogo || '';
        const displayDate = opts.displayDate || '';
        const qrBoxHtml = opts.qrBoxHtml || '';

        // 1. Top Class Matrix (filtered by optional Top Category & Top Brand)
        const matrixItems = items.filter(it => {
            if (brandId && String(it.brand_id || '') !== String(brandId)) return false;
            if (catId && String(it.category_id || '') !== String(catId)) return false;
            return true;
        });
        const classOrder = ['B', 'C', 'D', 'E'];
        const classMap = new Map();
        const sizeRowsMap = new Map();

        matrixItems.forEach(it => {
            const cls = this.parsePipeClassLabel(it.class, it.item_name || it.name);
            if (!cls) return;
            if (!classMap.has(cls.key)) classMap.set(cls.key, cls.label);

            const sz = this.parsePipeSizeInches(it.size, it.item_name || it.name);
            if (!sizeRowsMap.has(sz.label)) {
                sizeRowsMap.set(sz.label, { sortVal: sz.val, label: sz.label, cells: {} });
            }
            const calc = this.computePipeFeetMeterRates(it);
            if (calc) {
                sizeRowsMap.get(sz.label).cells[cls.key] = calc;
            }
        });

        const sortedClasses = Array.from(classMap.entries()).sort((a, b) => {
            const ia = classOrder.indexOf(a[0]);
            const ib = classOrder.indexOf(b[0]);
            if (ia !== -1 && ib !== -1) return ia - ib;
            if (ia !== -1) return -1;
            if (ib !== -1) return 1;
            return a[0].localeCompare(b[0]);
        });
        const sortedSizes = Array.from(sizeRowsMap.values()).sort((a, b) => a.sortVal - b.sortVal);

        let matrixTableHtml = '';
        if (sortedClasses.length > 0 && sortedSizes.length > 0) {
            const fmtNum = (n) => n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
            let clsHeaders = '';
            let ratePerHeaders = '';
            let unitHeaders = '';
            sortedClasses.forEach(([, clsLabel]) => {
                clsHeaders += `<th colspan="2" style="background:#e2e8f0; color:#0f172a; font-size:11px; padding:4px; border:1px solid #000;">${clsLabel}</th>`;
                ratePerHeaders += `<th colspan="2" style="background:#f8fafc; color:#1e293b; font-size:10px; padding:3px; border:1px solid #000;">Rate Per</th>`;
                unitHeaders += `<th style="background:#f8fafc; color:#0f172a; font-size:10px; padding:3px; border:1px solid #000;">Feet</th><th style="background:#f8fafc; color:#0f172a; font-size:10px; padding:3px; border:1px solid #000;">Meter</th>`;
            });

            let bodyRowsHtml = '';
            sortedSizes.forEach((rowObj, idx) => {
                const rowBg = idx % 2 === 0 ? '#ffffff' : '#f8fafc';
                bodyRowsHtml += `<tr style="background:${rowBg};">`;
                bodyRowsHtml += `<td style="text-align:center; font-weight:700; padding:3px 6px; border:1px solid #000; background:#eef2ff;">${rowObj.label}</td>`;
                sortedClasses.forEach(([clsKey]) => {
                    const cData = rowObj.cells[clsKey];
                    if (cData) {
                        bodyRowsHtml += `<td style="text-align:right; font-weight:600; padding:3px 6px; border:1px solid #000;">${fmtNum(cData.perFeet)}</td>`;
                        bodyRowsHtml += `<td style="text-align:right; font-weight:600; padding:3px 6px; border:1px solid #000;">${fmtNum(cData.perMeter)}</td>`;
                    } else {
                        bodyRowsHtml += `<td style="text-align:center; color:#94a3b8; padding:3px 6px; border:1px solid #000;">-</td>`;
                        bodyRowsHtml += `<td style="text-align:center; color:#94a3b8; padding:3px 6px; border:1px solid #000;">-</td>`;
                    }
                });
                bodyRowsHtml += `</tr>`;
            });

            matrixTableHtml = `
                <table style="width:100%; border-collapse:collapse; margin-top:4px; border:1.5px solid #000;">
                    <thead>
                        <tr>
                            <th rowspan="3" style="width:70px; background:#e2e8f0; color:#0f172a; font-size:11px; vertical-align:middle; text-align:center; border:1px solid #000;">Size</th>
                            ${clsHeaders}
                        </tr>
                        <tr>${ratePerHeaders}</tr>
                        <tr>${unitHeaders}</tr>
                    </thead>
                    <tbody>${bodyRowsHtml}</tbody>
                </table>
            `;
        } else {
            matrixTableHtml = `<div style="padding:12px; border:1px dashed #cbd5e1; text-align:center; color:#64748b; font-size:11px;">No class-wise pipe items found matching the top filter.</div>`;
        }

        // 2. Bottom Brand-wise Summary (Strictly user-checked brands, compact unified table without repeated centered brand headings)
        let bottomBrandsHtml = '';
        const combinedSummaryLines = [];
        if (checkedBrandIds.length > 0) {
            const allBrandsList = this.meta?.brands || [];
            checkedBrandIds.forEach(bIdStr => {
                const bMeta = allBrandsList.find(b => String(b.id) === bIdStr);
                const bName = bMeta ? bMeta.name : (items.find(it => String(it.brand_id || '') === bIdStr)?.brand_name || 'Brand');
                const bItems = items.filter(it => String(it.brand_id || '') === bIdStr);
                if (bItems.length === 0) return;

                const below2 = [];
                const twoAndAbove = [];
                const otherItems = [];
                bItems.forEach(it => {
                    const r = parseFloat(it.custom_price !== undefined ? it.custom_price : (it.selling_price || 0));
                    if (!(r > 0)) return;
                    const sz = this.parsePipeSizeInches(it.size, it.item_name || it.name);
                    const unitLbl = (it.unit || 'Kgs').toLowerCase().includes('kg') ? '/Kg' : ('/' + (it.unit || 'Pc'));
                    const entry = { rate: r, unitLbl, sizeLabel: sz.label, name: it.item_name || it.name || '-' };
                    if (sz.val < 2) below2.push(entry);
                    else if (sz.val >= 2 && sz.val < 9000) twoAndAbove.push(entry);
                    else otherItems.push(entry);
                });

                const addSlabLines = (list, slabTitle) => {
                    if (list.length === 0) return;
                    const uniqueRates = [...new Set(list.map(x => `${x.rate.toFixed(2)}|${x.unitLbl}`))];
                    if (uniqueRates.length === 1) {
                        const [rateVal, uLbl] = uniqueRates[0].split('|');
                        const rNum = parseFloat(rateVal);
                        const dispR = opts.roundRates
                            ? Math.round(rNum).toLocaleString('en-US')
                            : (Number.isInteger(rNum) ? rNum.toLocaleString('en-US') : rNum.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
                        combinedSummaryLines.push({ label: `${bName} ${slabTitle}`, rateText: dispR, unitText: uLbl });
                    } else {
                        const byRate = new Map();
                        list.forEach(x => {
                            const key = `${x.rate.toFixed(2)}|${x.unitLbl}`;
                            if (!byRate.has(key)) byRate.set(key, []);
                            byRate.get(key).push(x.sizeLabel);
                        });
                        byRate.forEach((sizesArr, key) => {
                            const [rateVal, uLbl] = key.split('|');
                            const rNum = parseFloat(rateVal);
                            const dispR = opts.roundRates
                                ? Math.round(rNum).toLocaleString('en-US')
                                : (Number.isInteger(rNum) ? rNum.toLocaleString('en-US') : rNum.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
                            const uniqSizes = [...new Set(sizesArr)].join(', ');
                            combinedSummaryLines.push({ label: `${bName} ${slabTitle} (${uniqSizes})`, rateText: dispR, unitText: uLbl });
                        });
                    }
                };

                addSlabLines(below2, 'Below 2"');
                addSlabLines(twoAndAbove, '2" & Above');
                if (otherItems.length > 0 && below2.length === 0 && twoAndAbove.length === 0) {
                    addSlabLines(otherItems, 'Rates');
                }
            });
        }

        if (combinedSummaryLines.length > 0) {
            const lineRows = combinedSummaryLines.map((ln, lIdx) => `
                <tr>
                    <td style="width:32px; font-weight:700; padding:4px 8px; border-bottom:1px solid #f1f5f9;">${lIdx + 1}</td>
                    <td style="font-weight:700; padding:4px 8px; color:#0f172a; border-bottom:1px solid #f1f5f9;">${ln.label}</td>
                    <td style="width:95px; text-align:right; font-weight:800; padding:4px 10px; color:#0f172a; border-bottom:1px solid #f1f5f9;">${ln.rateText}</td>
                    <td style="width:55px; text-align:left; font-weight:700; padding:4px 6px; color:#334155; border-bottom:1px solid #f1f5f9;">${ln.unitText}</td>
                </tr>
            `).join('');
            bottomBrandsHtml = `
                <div style="margin-top:16px; page-break-inside:avoid;">
                    <table style="width:76%; margin:0 auto; border-collapse:collapse; font-size:11.5px;">
                        <tbody>${lineRows}</tbody>
                    </table>
                </div>
            `;
        }

        const headerBlock = this.buildExecutiveHeaderHtml({
            compName,
            compDeals: opts.compDeals,
            compLogo,
            displayDate,
            titleSuffix: opts.titleSuffix,
            bannerStyle: opts.bannerStyle || 'pipes',
            showStandards: opts.showStandards,
            useSysHeader: opts.useSysHeader,
            useCustomHeader: opts.useCustomHeader
        });

        const footerBlock = this.buildExecutiveFooterHtml({
            compName,
            compAddr,
            compPhone
        });

        return `
            <div style="${opts.forImage ? '' : 'min-height:272mm; display:flex; flex-direction:column;'}">
                <div style="flex:1;">
                    ${headerBlock}

                    <div style="text-align:center; margin:4px 0 6px;">
                        <div style="font-size:14px; font-weight:900; color:#0f172a; letter-spacing:0.3px;">${matrixHeading} <span style="font-size:11px; font-weight:700; color:#475569;">(${tierBadge})</span></div>
                    </div>

                    ${matrixTableHtml}

                    ${bottomBrandsHtml}
                </div>

                <div style="margin-top:auto; padding-top:14px;">
                    <div style="display:flex; justify-content:space-between; align-items:flex-end; border-top:1.5px solid #000; padding-top:8px;">
                        <div style="font-size:10.5px; color:#0f172a; line-height:1.45;">
                            <div style="font-weight:800; font-style:italic;">Terms &amp; Conditions</div>
                            <div style="font-weight:700;">${matrixTerms}</div>
                        </div>
                        <div style="display:flex; align-items:flex-end; gap:14px;">
                            ${qrBoxHtml}
                            <div style="text-align:center; width:135px;">
                                <div style="border-top:1px solid #0f172a; padding-top:3px; font-size:10px; font-weight:700; color:#0f172a;">Authorized Signature</div>
                            </div>
                        </div>
                    </div>
                    ${footerBlock}
                </div>
            </div>
        `;
    },

    onPrintPriceTypeChange: function(type) {
        const custRow = document.getElementById('plm_print_cust_row');
        if (custRow) custRow.style.display = type === 'customer' ? 'flex' : 'none';
    },

    executePrint: async function() {
        const format = document.getElementById('plm_print_format')?.value || 'catalog';
        const priceType = document.getElementById('plm_print_price_type')?.value || 'general';
        const custId = document.getElementById('plm_print_cust_select')?.value || '';
        const brandId = document.getElementById('plm_print_brand_select')?.value || '';
        const catId = document.getElementById('plm_print_cat_select')?.value || '';
        const printDate = document.getElementById('plm_print_date')?.value || new Date().toISOString().split('T')[0];
        const roundRates = !!document.getElementById('plm_print_round_rates')?.checked;

        // Column selection flags
        const colSno = document.getElementById('plm_col_sno')?.checked ?? true;
        const colCode = document.getElementById('plm_col_code')?.checked ?? true;
        const colName = true; // Always on
        const colBrand = document.getElementById('plm_col_brand')?.checked ?? true;
        const colSize = document.getElementById('plm_col_size')?.checked ?? true;
        const colRate = true; // Always on
        const colCtn = document.getElementById('plm_col_ctn')?.checked ?? true;
        const colRateCtn = document.getElementById('plm_col_rate_ctn')?.checked ?? true;
        const colImage = document.getElementById('plm_col_image')?.checked ?? true;
        const colNotes = document.getElementById('plm_col_notes')?.checked ?? false;
        const colQrCode = document.getElementById('plm_print_qr_code')?.checked ?? true;

        if (priceType === 'customer' && !custId) {
            alert("Please select a customer for Customer Negotiated Price List.");
            return;
        }

        // Close modal
        document.getElementById('plm_print_dialog_modal').style.display = 'none';

        try {
            let items = [];
            let customerName = '';
            let apiRateDate = '';

            if (priceType === 'customer') {
                let url = `api/price_management.php?action=get_customer_price_list&company_id=${this.getCompanyId()}&customer_id=${custId}`;
                if (brandId && format !== 'class_matrix') url += `&brand_id=${brandId}`;
                const res = await fetch(url);
                const data = await res.json();
                if (data.status === 'success') {
                    items = data.customer_prices || [];
                    if (items.length > 0) customerName = items[0].customer_name || '';
                    apiRateDate = data.latest_rate_date || '';
                }
            } else {
                const printTier = priceType === 'retailer' ? 'Retailer' : (priceType === 'dealer_wholesaler' ? 'Dealer / Wholesaler' : 'General');
                let url = `api/price_management.php?action=get_general_price_list&company_id=${this.getCompanyId()}&tier=${encodeURIComponent(printTier)}`;
                if (catId && format !== 'class_matrix') url += `&category_id=${catId}`;
                if (brandId && format !== 'class_matrix') url += `&brand_id=${brandId}`;
                const res = await fetch(url);
                const data = await res.json();
                if (data.status === 'success') {
                    items = data.items || [];
                    apiRateDate = data.latest_rate_date || '';
                }
            }

            if (items.length === 0) {
                alert("No items found matching the selected print criteria.");
                return;
            }

            // Company info from live database
            const co = this.meta?.company || {};
            const compName = co.name || 'SOFTIFYX ERP';
            const compDeals = co.deals_in || '';
            const compAddr = co.address || '';
            const compPhone = co.phone ? `Tel: ${co.phone}` : '';
            const compLogo = co.logo_data || '';
            const titleSuffix = (document.getElementById('plm_print_title_suffix')?.value || '').trim();
            const bannerStyle = document.getElementById('plm_print_banner_style')?.value || (format === 'class_matrix' ? 'pipes' : 'fittings');
            const showStandards = document.getElementById('plm_print_std_logos')?.checked ?? true;
            const useSysHeader = document.getElementById('plm_print_use_sys_header')?.checked ?? true;
            const useCustomHeader = document.getElementById('plm_print_use_custom_header')?.checked ?? false;

            // Use the actual date when rates were changed / applied
            const effectiveDate = apiRateDate || printDate;
            let displayDate = effectiveDate;
            try {
                const parts = effectiveDate.split('-');
                if (parts.length === 3) {
                    displayDate = `${parts[2]}-${parts[1]}-${parts[0].slice(-2)}`;
                }
            } catch(e) {}

            const currentUrl = window.location.href.split('#')[0].split('?')[0];
            const dirUrl = currentUrl.substring(0, currentUrl.lastIndexOf('/') + 1);
            let qrUrl = `${dirUrl}catalog.php?company_id=${this.getCompanyId()}`;
            if (custId) qrUrl += `&cust=${custId}`;
            if (brandId) qrUrl += `&brand=${brandId}`;
            if (catId) qrUrl += `&cat=${catId}`;

            const qrImgSrc = colQrCode ? this.generateQrDataUrl(qrUrl) : '';
            const qrBoxHtml = (colQrCode && qrImgSrc) ? `
                <div style="text-align:center; padding:2px 0 4px 14px; flex-shrink:0; line-height:1.25;">
                    <div style="background:#ffffff; padding:4px; border:1px solid #94a3b8; border-radius:4px; display:inline-block; box-shadow:0 1px 2px rgba(0,0,0,0.04);">
                        <img src="${qrImgSrc}" alt="Live QR" style="width:76px; height:76px; display:block; margin:auto;">
                    </div>
                    <div style="font-size:8px; font-weight:800; color:#0f172a; margin-top:4px; padding-bottom:2px; line-height:1.2; text-transform:uppercase; letter-spacing:0.4px;">Scan for Live Rates</div>
                </div>
            ` : '';

            const printWindow = window.open('', '_blank', 'width=1050,height=800');

            const custSubheader = customerName ? `<div style="font-size:12px; font-weight:700; color:#1e293b; margin-bottom:6px; background:#f8fafc; padding:4px 8px; border:1px solid #cbd5e1; border-radius:4px;">Customer: <span style="color:#ea580c;">${customerName}</span></div>` : '';

            // Common Header & Footer HTML (Database-driven Executive Design)
            const headerHtml = `
                ${this.buildExecutiveHeaderHtml({
                    compName,
                    compDeals,
                    compLogo,
                    displayDate,
                    titleSuffix,
                    bannerStyle,
                    showStandards,
                    useSysHeader,
                    useCustomHeader
                })}
                ${custSubheader}
            `;
            const footerHtml = this.buildExecutiveFooterHtml({
                compName,
                compAddr,
                compPhone
            });

            // Common Print Styles
            const commonStyles = `
                @page {
                    size: A4 portrait;
                    margin: 8mm 10mm;
                }
                * { box-sizing: border-box; }
                body {
                    font-family: Arial, "Helvetica Neue", Helvetica, sans-serif;
                    color: #000;
                    background: #fff;
                    margin: 0;
                    padding: 10px 14px;
                    font-size: 11px;
                    -webkit-print-color-adjust: exact;
                    print-color-adjust: exact;
                }
                .catalog-container {
                    width: 100%;
                    max-width: 840px;
                    margin: auto;
                }
                .catalog-header {
                    display: flex;
                    justify-content: space-between;
                    align-items: center;
                    position: relative;
                    margin-bottom: 4px;
                }
                .header-brand-box {
                    display: flex;
                    align-items: center;
                    gap: 12px;
                }
                .logo-img {
                    max-height: 52px;
                    max-width: 90px;
                    object-fit: contain;
                }
                .logo-fallback {
                    font-size: 32px;
                    font-weight: 900;
                    color: #ea580c;
                    letter-spacing: -2px;
                    line-height: 1;
                }
                .comp-title-box {
                    display: flex;
                    flex-direction: column;
                }
                .comp-name-main {
                    font-size: 26px;
                    font-weight: 900;
                    color: #334155;
                    letter-spacing: 0.5px;
                    line-height: 1.05;
                    text-transform: uppercase;
                }
                .comp-sub-details {
                    font-size: 10.5px;
                    font-weight: 700;
                    color: #ea580c;
                    letter-spacing: 0.3px;
                    margin-top: 2px;
                }
                .header-swoop {
                    position: relative;
                    width: 220px;
                    height: 55px;
                    overflow: hidden;
                }
                .header-swoop::before {
                    content: "";
                    position: absolute;
                    top: 0;
                    right: 0;
                    width: 200px;
                    height: 55px;
                    background: #ea580c;
                    border-bottom-left-radius: 90px;
                    z-index: 1;
                }
                .header-swoop::after {
                    content: "";
                    position: absolute;
                    top: 0;
                    right: 0;
                    width: 175px;
                    height: 48px;
                    background: #cbd5e1;
                    border-bottom-left-radius: 80px;
                    z-index: 2;
                }
                .ribbon-bar {
                    display: flex;
                    justify-content: space-between;
                    align-items: center;
                    background: #ea580c;
                    height: 34px;
                    border-radius: 4px;
                    position: relative;
                    padding: 0 10px;
                    margin-bottom: 8px;
                    box-shadow: 0 1px 3px rgba(0,0,0,0.1);
                }
                .pill-title {
                    position: absolute;
                    left: 50%;
                    transform: translateX(-50%);
                    background: #334155;
                    color: #ffffff;
                    font-size: 16px;
                    font-weight: 800;
                    padding: 4px 34px;
                    border-radius: 18px;
                    border: 2px solid #ea580c;
                    letter-spacing: 0.5px;
                    box-shadow: 0 2px 5px rgba(0,0,0,0.25);
                }
                .date-badge {
                    margin-left: auto;
                    color: #ffffff;
                    font-size: 11.5px;
                    font-weight: 800;
                    letter-spacing: 0.5px;
                }
                table.cat-table {
                    width: 100%;
                    border-collapse: collapse;
                    border: 1.5px solid #000;
                    font-size: 11px;
                }
                table.cat-table th {
                    border: 1px solid #9a3412;
                    background: #ea580c;
                    color: #ffffff;
                    font-size: 11.5px;
                    font-weight: 900;
                    text-align: center;
                    padding: 6px 4px;
                    text-transform: uppercase;
                }
                table.cat-table td {
                    border: 1px solid #000;
                    padding: 3px 5px;
                    font-size: 11px;
                    color: #000;
                }
                td.cell-group-name {
                    vertical-align: middle;
                    text-align: center;
                    font-size: 11.5px;
                    font-weight: 900;
                    letter-spacing: 0.5px;
                    padding: 4px 6px;
                    background: #ffffff;
                }
                td.cell-image {
                    vertical-align: middle;
                    text-align: center;
                    padding: 4px;
                    width: 95px;
                    background: #ffffff;
                }
                .footer-note {
                    font-size: 10.5px;
                    font-style: italic;
                    font-weight: 800;
                    padding: 4px 6px;
                    background: #f8fafc;
                }
                .footer-address {
                    font-size: 11px;
                    font-style: italic;
                    font-weight: 800;
                    padding: 4px 6px;
                    background: #f8fafc;
                }
                .catalog-bottom-bar {
                    width: 100%;
                    height: 14px;
                    background: #334155;
                    border-bottom: 5px solid #ea580c;
                    margin-top: 8px;
                    border-radius: 2px;
                }
                @media print {
                    body { padding: 0; }
                    button { display: none !important; }
                    tr { page-break-inside: avoid; }
                }
            `;

            if (format === 'catalog') {
                // Group items by Sub Category Name (Fitting Group)
                const groups = {};
                items.forEach(it => {
                    const groupKey = it.sub_name ? it.sub_name.trim().toUpperCase() : (it.item_name || it.name || 'FITTINGS').trim().toUpperCase();
                    if (!groups[groupKey]) {
                        groups[groupKey] = {
                            name: groupKey,
                            image: it.sub_image || '',
                            items: []
                        };
                    }
                    groups[groupKey].items.push(it);
                });

                // Build Table Headers dynamically based on checked columns
                let ths = [];
                if (colSno) ths.push('<th style="width: 45px;">S.no</th>');
                if (colCode) ths.push('<th style="width: 85px;">Item Code</th>');
                if (colName) ths.push('<th>ITEMS NAME</th>');
                if (colBrand) ths.push('<th style="width: 90px;">Brand</th>');
                if (colSize) ths.push('<th style="width: 75px;">SIZE</th>');
                if (colRate) ths.push('<th style="width: 85px;">RATE/PCS</th>');
                if (colCtn) ths.push('<th style="width: 75px;">PCS/CTN</th>');
                if (colRateCtn) ths.push('<th style="width: 95px;">RATE/CTN</th>');
                if (colImage) ths.push('<th style="width: 95px;">ITEMS</th>');
                if (colNotes) ths.push('<th>Notes</th>');
                const totalColSpan = ths.length;

                let tableRowsHtml = '';
                let serialNo = 1;

                Object.keys(groups).forEach(gKey => {
                    const grp = groups[gKey];
                    const rowCount = grp.items.length;
                    
                    grp.items.forEach((item, idx) => {
                        const size = item.size || '-';
                        const rate = parseFloat(item.custom_price !== undefined ? item.custom_price : (item.selling_price || 0));
                        const ctn = parseFloat(item.pcs_per_carton || item.qty_per_piece || item.carton || 0);
                        const rateCtn = ctn > 0 ? (rate * ctn) : 0;

                        const dispRate = roundRates ? Math.round(rate) : rate;
                        const dispRateCtn = roundRates ? (dispRate * ctn) : rateCtn;
                        const rateFormatted = dispRate.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: roundRates ? 0 : 2 });
                        const rateCtnFormatted = dispRateCtn > 0 ? Math.round(dispRateCtn).toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 0 }) : '-';
                        const ctnFormatted = ctn > 0 ? (Number.isInteger(ctn) ? ctn : ctn.toFixed(0)) : '-';

                        tableRowsHtml += '<tr>';
                        if (colSno) tableRowsHtml += `<td style="text-align:center; font-weight:700;">${serialNo++}</td>`;
                        if (colCode) tableRowsHtml += `<td style="text-align:center; font-weight:600;">${item.item_code || item.code || '-'}</td>`;

                        // First row of group spans all sizes for Item Name & Image
                        if (colName && idx === 0) {
                            tableRowsHtml += `<td rowspan="${rowCount}" class="cell-group-name">${grp.name}</td>`;
                        }
                        if (colBrand) tableRowsHtml += `<td style="text-align:center;">${item.brand_name || '-'}</td>`;
                        if (colSize) tableRowsHtml += `<td style="text-align:center; font-weight:700;">${size}</td>`;
                        if (colRate) tableRowsHtml += `<td style="text-align:right; font-weight:700; padding-right:8px;">${rateFormatted}</td>`;
                        if (colCtn) tableRowsHtml += `<td style="text-align:center; font-weight:700;">${ctnFormatted}</td>`;
                        if (colRateCtn) tableRowsHtml += `<td style="text-align:right; font-weight:700; padding-right:8px;">${rateCtnFormatted}</td>`;

                        if (colImage && idx === 0) {
                            let imgCell = '';
                            if (grp.image) {
                                imgCell = `<img src="${grp.image}" alt="${grp.name}" style="max-height:54px; max-width:85px; object-fit:contain; display:block; margin:auto;">`;
                            } else {
                                imgCell = `<span style="color:#94a3b8; font-size:10px;">${grp.name}</span>`;
                            }
                            tableRowsHtml += `<td rowspan="${rowCount}" class="cell-image">${imgCell}</td>`;
                        }
                        if (colNotes) tableRowsHtml += `<td style="font-size:10px;">${item.notes || '-'}</td>`;

                        tableRowsHtml += '</tr>';
                    });
                });

                const catalogHtml = `
<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8">
    <title>Price list - ${compName}</title>
    <style>${commonStyles}</style>
</head>
<body>
    <div class="catalog-container" style="min-height:274mm; display:flex; flex-direction:column;">
        <div style="flex:1;">
        ${headerHtml}

        <!-- Catalog Items Table -->
        <table class="cat-table">
            <thead>
                <tr>${ths.join('')}</tr>
            </thead>
            <tbody>
                ${tableRowsHtml}
                <tr>
                    <td colspan="${totalColSpan}" style="padding:0; border:1.5px solid #000; background:#f8fafc;">
                        <div style="display:flex; justify-content:space-between; align-items:center; padding:8px 12px 10px 12px;">
                            <div style="flex:1;">
                                <div style="font-size:10.5px; font-style:italic; font-weight:800; color:#0f172a;">1. All Prices are subject to change without prior Notice</div>
                            </div>
                            ${qrBoxHtml}
                        </div>
                    </td>
                </tr>
            </tbody>
        </table>
        </div>

        <!-- Executive Curved Footer (Pinned to Page Bottom) -->
        <div style="margin-top:auto; padding-top:8px; page-break-inside:avoid;">
            ${footerHtml}
        </div>
    </div>
</body>
</html>
                `;

                this.openPrintPreviewWithShare(printWindow, catalogHtml, {
                    title: `${titleSuffix ? titleSuffix + ' ' : ''}Price List`,
                    displayDate,
                    compName,
                    customerName,
                    customerId: custId
                });
            } else if (format === 'class_matrix') {
                const matrixHeading = (document.getElementById('plm_matrix_heading')?.value || '').trim() || 'BSS-3505';
                const matrixTerms = (document.getElementById('plm_matrix_terms')?.value || '').trim() || 'Rates are Ex-Factory | Subject to change whenever market rates change.';
                const checkedBrandIds = Array.from(document.querySelectorAll('#plm_matrix_brands_box .plm-matrix-brand-cb:checked')).map(cb => String(cb.value));

                const tierBadge = priceType === 'customer'
                    ? (customerName ? `Customer: ${customerName}` : 'Customer Negotiated')
                    : (priceType === 'retailer' ? 'Retailer Rate List' : (priceType === 'dealer_wholesaler' ? 'Dealer / Wholesaler Rate List' : 'General Rate List'));

                const innerSheetHtml = this.buildClassMatrixSheetHtml(items, {
                    matrixHeading, matrixTerms, checkedBrandIds, tierBadge,
                    brandId, catId, compName, compDeals, compAddr, compPhone, compLogo, displayDate, qrBoxHtml,
                    titleSuffix, bannerStyle, showStandards, useSysHeader, useCustomHeader, roundRates
                });

                const matrixHtml = `
<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8">
    <title>${matrixHeading} Price List - ${compName}</title>
    <style>${commonStyles}</style>
</head>
<body>
    <div class="catalog-container">
        ${innerSheetHtml}
    </div>
</body>
</html>
                `;
                this.openPrintPreviewWithShare(printWindow, matrixHtml, {
                    title: `${matrixHeading} Price List`,
                    displayDate,
                    compName,
                    customerName,
                    customerId: custId
                });
            } else if (format === 'pipe_size_list') {
                const pipeSheetHtml = this.buildPipeSizeGroupedHtml(items, {
                    compName, compDeals, compAddr, compPhone, compLogo, displayDate,
                    titleSuffix, bannerStyle, showStandards, useSysHeader, useCustomHeader,
                    qrBoxHtml, customerName, roundRates
                });
                const pipeHtml = `
<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8">
    <title>${titleSuffix ? titleSuffix + ' ' : ''}Pipe Price List - ${compName}</title>
    <style>${commonStyles}</style>
</head>
<body>
    <div class="catalog-container">
        ${pipeSheetHtml}
    </div>
</body>
</html>
                `;
                this.openPrintPreviewWithShare(printWindow, pipeHtml, {
                    title: `${titleSuffix ? titleSuffix + ' ' : ''}Pipe Price List`,
                    displayDate,
                    compName,
                    customerName,
                    customerId: custId
                });
            } else {
                // Standard Tabular Report (WITH SAME EXECUTIVE HEADER & CUSTOMIZABLE COLUMNS)
                let stdThs = [];
                if (colSno) stdThs.push('<th style="width: 40px;">#</th>');
                if (colCode) stdThs.push('<th style="width: 90px;">Item Code</th>');
                if (colName) stdThs.push('<th>Item Name</th>');
                if (colBrand) stdThs.push('<th style="width: 100px;">Brand</th>');
                if (colSize) stdThs.push('<th style="width: 75px;">Size</th>');
                if (colRate) stdThs.push('<th style="width: 85px; text-align:right;">Rate</th>');
                if (colCtn) stdThs.push('<th style="width: 75px; text-align:center;">Pcs/Ctn</th>');
                if (colRateCtn) stdThs.push('<th style="width: 95px; text-align:right;">Rate/Ctn</th>');
                if (colImage) stdThs.push('<th style="width: 80px; text-align:center;">Photo</th>');
                if (colNotes) stdThs.push('<th>Notes</th>');
                const stdTotalColSpan = stdThs.length;

                let stdRows = '';
                items.forEach((it, idx) => {
                    const price = parseFloat(it.custom_price !== undefined ? it.custom_price : (it.selling_price || 0));
                    const ctn = parseFloat(it.pcs_per_carton || it.qty_per_piece || it.carton || 0);
                    const rateCtn = ctn > 0 ? (price * ctn) : 0;

                    const dispPrice = roundRates ? Math.round(price) : price;
                    const dispRateCtn = roundRates ? (dispPrice * ctn) : rateCtn;

                    const priceFormatted = roundRates ? dispPrice.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 0 }) : dispPrice.toFixed(2);
                    const rateCtnFormatted = dispRateCtn > 0 ? Math.round(dispRateCtn).toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 0 }) : '-';
                    const ctnFormatted = ctn > 0 ? (Number.isInteger(ctn) ? ctn : ctn.toFixed(0)) : '-';

                    stdRows += '<tr>';
                    if (colSno) stdRows += `<td style="text-align:center;">${idx + 1}</td>`;
                    if (colCode) stdRows += `<td style="font-weight:600;">${it.item_code || it.code || '-'}</td>`;
                    if (colName) stdRows += `<td style="font-weight:700;">${it.item_name || it.name || '-'}</td>`;
                    if (colBrand) stdRows += `<td>${it.brand_name || '-'}</td>`;
                    if (colSize) stdRows += `<td style="text-align:center;">${it.size || '-'}</td>`;
                    if (colRate) stdRows += `<td style="text-align:right; font-weight:700;">${priceFormatted}</td>`;
                    if (colCtn) stdRows += `<td style="text-align:center; font-weight:600;">${ctnFormatted}</td>`;
                    if (colRateCtn) stdRows += `<td style="text-align:right; font-weight:700;">${rateCtnFormatted}</td>`;
                    if (colImage) {
                        const img = it.sub_image ? `<img src="${it.sub_image}" style="max-height:36px; max-width:60px; object-fit:contain; display:block; margin:auto;">` : '-';
                        stdRows += `<td style="text-align:center;">${img}</td>`;
                    }
                    if (colNotes) stdRows += `<td style="font-size:10px;">${it.notes || '-'}</td>`;
                    stdRows += '</tr>';
                });

                const stdHtml = `
<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8">
    <title>Price List - ${compName}</title>
    <style>${commonStyles}</style>
</head>
<body>
    <div class="catalog-container">
        ${headerHtml}

        <!-- Standard Items Table -->
        <table class="cat-table">
            <thead>
                <tr>${stdThs.join('')}</tr>
            </thead>
            <tbody>
                ${stdRows}
                <tr>
                    <td colspan="${stdTotalColSpan}" style="padding:0; border:1.5px solid #000; background:#f8fafc;">
                        <div style="display:flex; justify-content:space-between; align-items:center; padding:8px 12px 10px 12px;">
                            <div style="flex:1;">
                                <div style="font-size:10.5px; font-style:italic; font-weight:800; color:#0f172a;">1. All Prices are subject to change without prior Notice</div>
                                <div style="font-size:11px; font-style:italic; font-weight:800; color:#334155; margin-top:3px;">${compAddr} ${compPhone ? ' | ' + compPhone : ''}</div>
                            </div>
                            ${qrBoxHtml}
                        </div>
                    </td>
                </tr>
            </tbody>
        </table>

        <!-- Bottom Accent Strip -->
        <div class="catalog-bottom-bar"></div>
    </div>
</body>
</html>
                `;
                this.openPrintPreviewWithShare(printWindow, stdHtml, {
                    title: `${titleSuffix ? titleSuffix + ' ' : ''}Price List`,
                    displayDate,
                    compName,
                    customerName,
                    customerId: custId
                });
            }
        } catch(e) {
            console.error("Execute print error:", e);
            alert("Error generating price list printout.");
        }
    },

    openPrintPreviewWithShare: function(printWindow, rawHtml, meta) {
        const coId = this.getCompanyId();
        const title = (meta && meta.title) ? meta.title : 'Price List';
        const displayDate = (meta && meta.displayDate) ? meta.displayDate : '';
        const compName = (meta && meta.compName) ? meta.compName : 'SEASTONE';
        const customerName = (meta && meta.customerName) ? meta.customerName : '';
        const customerId = (meta && meta.customerId) ? String(meta.customerId) : '';

        let customerPhone = '';
        const custList = (this.meta && Array.isArray(this.meta.customers)) ? this.meta.customers : (Array.isArray(this.customers) ? this.customers : []);
        if (customerId && custList.length) {
            const cust = custList.find(c => String(c.id) === customerId);
            if (cust && (cust.phone || cust.mobile || cust.telephone)) {
                customerPhone = String(cust.phone || cust.mobile || cust.telephone || '').trim();
            }
        }

        const styleMatch = rawHtml.match(/<style[^>]*>([\s\S]*?)<\/style>/i);
        const bodyMatch = rawHtml.match(/<body[^>]*>([\s\S]*?)<\/body>/i);
        const innerStyles = styleMatch ? styleMatch[1] : '';
        const innerBody = bodyMatch ? bodyMatch[1] : rawHtml;

        const baseHref = new URL('./', window.location.href).href;
        const apiUrl = new URL(`api/price_management.php?action=save_share_snapshot&company_id=${coId}`, window.location.href).href;
        const html2pdfUrl = new URL('assets/js/html2pdf.bundle.min.js', window.location.href).href;
        const faUrl = 'https://cdnjs.cloudflare.com/ajax/libs/font-awesome/5.15.4/css/all.min.css';

        const cleanSnapshotHtml = `<style>${innerStyles}</style>\n${innerBody}`;
        const safeFilename = title.replace(/[^a-zA-Z0-9_-]/g, '_') + (displayDate ? '_' + displayDate.replace(/[^a-zA-Z0-9_-]/g, '_') : '');

        const previewBarCss = `
            <style>
                .plm-preview-bar {
                    position: fixed;
                    top: 0;
                    left: 0;
                    right: 0;
                    background: #0f172a;
                    color: #ffffff;
                    padding: 8px 18px;
                    display: flex;
                    align-items: center;
                    justify-content: space-between;
                    z-index: 999999;
                    box-shadow: 0 3px 10px rgba(0, 0, 0, 0.35);
                    font-family: 'Segoe UI', Tahoma, Arial, sans-serif;
                }
                .plm-preview-bar .plm-bar-left {
                    display: flex;
                    align-items: center;
                    gap: 10px;
                    min-width: 0;
                }
                .plm-preview-bar .plm-bar-pill {
                    background: #1e293b;
                    border: 1px solid #334155;
                    padding: 3px 9px;
                    border-radius: 4px;
                    font-weight: 800;
                    font-size: 11.5px;
                    color: #38bdf8;
                    white-space: nowrap;
                }
                .plm-preview-bar .plm-bar-title {
                    font-size: 12.5px;
                    font-weight: 700;
                    color: #f8fafc;
                    white-space: nowrap;
                    overflow: hidden;
                    text-overflow: ellipsis;
                }
                .plm-preview-bar .plm-bar-date {
                    font-size: 11px;
                    color: #94a3b8;
                    white-space: nowrap;
                }
                .plm-preview-bar .plm-bar-actions {
                    display: flex;
                    align-items: center;
                    gap: 8px;
                }
                .plm-preview-bar button {
                    border: none;
                    padding: 6px 14px;
                    border-radius: 5px;
                    font-weight: 700;
                    font-size: 12px;
                    cursor: pointer;
                    color: #ffffff;
                    display: inline-flex;
                    align-items: center;
                    gap: 6px;
                    white-space: nowrap;
                }
                .plm-preview-bar .plm-btn-print { background: var(--theme-primary, #1F4E79); }
                .plm-preview-bar .plm-btn-print:hover { filter: brightness(0.92); }
                .plm-preview-bar .plm-btn-pdf { background: var(--theme-primary, #1F4E79); }
                .plm-preview-bar .plm-btn-pdf:hover { filter: brightness(0.92); }
                .plm-preview-bar .plm-btn-wa { background: #25D366; }
                .plm-preview-bar .plm-btn-wa:hover { background: #16a34a; }
                .plm-preview-bar .plm-fit-group {
                    display: inline-flex;
                    align-items: center;
                    gap: 4px;
                    background: #1e293b;
                    border: 1px solid #334155;
                    padding: 3px 7px;
                    border-radius: 5px;
                    font-size: 11px;
                    color: #e2e8f0;
                }
                .plm-preview-bar .plm-fit-btn {
                    background: #334155;
                    color: #f8fafc;
                    padding: 3px 7px;
                    font-size: 11px;
                    border-radius: 4px;
                    min-width: 22px;
                    justify-content: center;
                }
                .plm-preview-bar .plm-fit-btn:hover { background: #475569; }
                .plm-preview-bar .plm-fit-auto { background: #0d9488; color: #fff; padding: 4px 9px; font-size: 11px; }
                .plm-preview-bar .plm-fit-auto:hover { background: #0f766e; }
                .plm-preview-bar button:disabled { opacity: 0.65; cursor: wait; }
                @media screen {
                    body { padding-top: 52px !important; }
                }
                @media print {
                    .no-print, .plm-preview-bar { display: none !important; }
                    body { padding-top: 0 !important; }
                }
            </style>
        `;

        const previewBarHtml = `
            <div class="plm-preview-bar no-print">
                <div class="plm-bar-left">
                    <span class="plm-bar-pill"><i class="fas fa-tags"></i> PRICE LIST</span>
                    <span class="plm-bar-title">${title.replace(/</g, '&lt;')}</span>
                    ${displayDate ? `<span class="plm-bar-date">(${displayDate.replace(/</g, '&lt;')})</span>` : ''}
                </div>
                <div class="plm-bar-actions">
                    <div class="plm-fit-group" title="Adjust table row spacing to fill page cleanly">
                        <span>Row Space:</span>
                        <button type="button" class="plm-fit-btn" onclick="plmAdjustRowPad(-1)">-</button>
                        <strong id="plmPadLbl" style="min-width:26px; text-align:center; color:#38bdf8;">Auto</strong>
                        <button type="button" class="plm-fit-btn" onclick="plmAdjustRowPad(1)">+</button>
                    </div>
                    <div class="plm-fit-group" title="Adjust table font size">
                        <span>Font:</span>
                        <button type="button" class="plm-fit-btn" onclick="plmAdjustFontSize(-0.5)">-</button>
                        <strong id="plmFontLbl" style="min-width:28px; text-align:center; color:#38bdf8;">Auto</strong>
                        <button type="button" class="plm-fit-btn" onclick="plmAdjustFontSize(0.5)">+</button>
                    </div>
                    <button type="button" class="plm-fit-auto" onclick="plmAutoFillPage()" title="Auto-stretch rows to fill A4 page cleanly">
                        <i class="fas fa-arrows-alt-v"></i> Fill Page
                    </button>
                    <button type="button" class="plm-fit-btn" onclick="plmResetSpacing()" title="Reset default spacing">Reset</button>
                    <button type="button" class="plm-btn-print" onclick="window.print()">
                        <i class="fas fa-print"></i> Print
                    </button>
                    <button type="button" class="plm-btn-pdf" onclick="plmDownloadPdf()">
                        <i class="fas fa-file-pdf"></i> Download PDF
                    </button>
                    <button type="button" id="plmWaShareBtn" class="plm-btn-wa" onclick="plmShareWhatsApp()">
                        <i class="fab fa-whatsapp" style="font-size: 14px;"></i> WhatsApp
                    </button>
                </div>
            </div>
        `;

        const previewScript = `
            <script src="${html2pdfUrl}"><\/script>
            <script>
                var __PLM_SHARE_DATA = ${JSON.stringify({
                    apiUrl,
                    baseHref,
                    title,
                    displayDate,
                    compName,
                    customerName,
                    customerPhone,
                    safeFilename,
                    snapshotHtml: cleanSnapshotHtml
                })};
                var __plmCachedShareUrl = null;
                var __plmRowPad = null;
                var __plmFontSize = null;

                function plmGetDynStyleText() {
                    var rules = '';
                    if (__plmRowPad !== null) {
                        rules += '.catalog-container table tbody td, .catalog-container table thead th { padding-top: ' + __plmRowPad + 'px !important; padding-bottom: ' + __plmRowPad + 'px !important; }\\n';
                    }
                    if (__plmFontSize !== null) {
                        rules += '.catalog-container table tbody td { font-size: ' + __plmFontSize + 'px !important; }\\n';
                    }
                    return rules;
                }

                function plmApplySpacing() {
                    __plmCachedShareUrl = null;
                    var st = document.getElementById('plm-dyn-spacing-style');
                    if (!st) {
                        st = document.createElement('style');
                        st.id = 'plm-dyn-spacing-style';
                        document.head.appendChild(st);
                    }
                    st.textContent = plmGetDynStyleText();
                    var pLbl = document.getElementById('plmPadLbl');
                    var fLbl = document.getElementById('plmFontLbl');
                    if (pLbl) pLbl.textContent = (__plmRowPad !== null) ? (__plmRowPad + 'px') : 'Auto';
                    if (fLbl) fLbl.textContent = (__plmFontSize !== null) ? (__plmFontSize + 'px') : 'Auto';
                }

                function plmAdjustRowPad(delta) {
                    if (__plmRowPad === null) __plmRowPad = 4;
                    __plmRowPad = Math.max(1, Math.min(24, __plmRowPad + delta));
                    plmApplySpacing();
                }

                function plmAdjustFontSize(delta) {
                    if (__plmFontSize === null) __plmFontSize = 10.5;
                    __plmFontSize = Math.max(8, Math.min(16, Math.round((__plmFontSize + delta) * 2) / 2));
                    plmApplySpacing();
                }

                function plmResetSpacing() {
                    __plmRowPad = null;
                    __plmFontSize = null;
                    plmApplySpacing();
                }

                function plmAutoFillPage() {
                    var container = document.querySelector('.catalog-container');
                    var tbl = container ? container.querySelector('table') : null;
                    if (!container || !tbl) return;
                    // Target ~1035px (274mm A4 printable height)
                    var targetH = 1020;
                    __plmRowPad = 2;
                    plmApplySpacing();
                    if (container.scrollHeight > targetH + 20) {
                        return; // Already multi-page, keep compact
                    }
                    for (var pad = 3; pad <= 20; pad++) {
                        __plmRowPad = pad;
                        plmApplySpacing();
                        if (container.scrollHeight > targetH) {
                            __plmRowPad = Math.max(2, pad - 1);
                            plmApplySpacing();
                            break;
                        }
                    }
                }

                function plmDownloadPdf() {
                    var el = document.querySelector('.catalog-container') || document.body;
                    if (window.html2pdf) {
                        html2pdf().set({
                            margin: [4, 4, 4, 4],
                            filename: __PLM_SHARE_DATA.safeFilename + '.pdf',
                            image: { type: 'jpeg', quality: 0.98 },
                            html2canvas: { scale: 2, useCORS: true, logging: false },
                            jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' }
                        }).from(el).save();
                    } else {
                        window.print();
                    }
                }

                async function plmShareWhatsApp() {
                    var btn = document.getElementById('plmWaShareBtn');
                    var origHtml = btn ? btn.innerHTML : '';
                    try {
                        if (btn) {
                            btn.disabled = true;
                            btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Preparing Link...';
                        }
                        var fullUrl = __plmCachedShareUrl;
                        if (!fullUrl) {
                            var dynCss = plmGetDynStyleText();
                            var finalSnapshot = dynCss
                                ? (__PLM_SHARE_DATA.snapshotHtml + '\\n<style>' + dynCss + '</style>')
                                : __PLM_SHARE_DATA.snapshotHtml;
                            var res = await fetch(__PLM_SHARE_DATA.apiUrl, {
                                method: 'POST',
                                credentials: 'same-origin',
                                headers: { 'Content-Type': 'application/json' },
                                body: JSON.stringify({
                                    title: __PLM_SHARE_DATA.title,
                                    catalog_date: __PLM_SHARE_DATA.displayDate,
                                    html_snapshot: finalSnapshot
                                })
                            });
                            var data = await res.json();
                            if (!data || data.status !== 'success' || !data.share_url) {
                                alert((data && data.message) ? data.message : 'Unable to create Price List share link.');
                                return;
                            }
                            fullUrl = new URL(data.share_url, __PLM_SHARE_DATA.baseHref).href;
                            __plmCachedShareUrl = fullUrl;
                        }

                        var rawPhone = (__PLM_SHARE_DATA.customerPhone || '').replace(/[^0-9]/g, '');
                        if (rawPhone.startsWith('03') && rawPhone.length === 11) {
                            rawPhone = '92' + rawPhone.substring(1);
                        }
                        var msg = '*' + __PLM_SHARE_DATA.compName.toUpperCase() + '*\\n' +
                                  '*' + __PLM_SHARE_DATA.title + '*\\n' +
                                  (__PLM_SHARE_DATA.displayDate ? ('Date: ' + __PLM_SHARE_DATA.displayDate + '\\n') : '') +
                                  (__PLM_SHARE_DATA.customerName ? ('Customer: ' + __PLM_SHARE_DATA.customerName + '\\n') : '') +
                                  '--------------------------------\\n' +
                                  'Price List dekhne aur PDF download karne ke liye link kholein:\\n' +
                                  fullUrl;

                        var waUrl = (rawPhone.length >= 10)
                            ? ('https://api.whatsapp.com/send?phone=' + rawPhone + '&text=' + encodeURIComponent(msg))
                            : ('https://api.whatsapp.com/send?text=' + encodeURIComponent(msg));
                        window.open(waUrl, '_blank');
                    } catch (err) {
                        console.error('WhatsApp share error:', err);
                        alert('WhatsApp share link banate waqt error aaya.');
                    } finally {
                        if (btn) {
                            btn.disabled = false;
                            btn.innerHTML = origHtml;
                        }
                    }
                }
            <\/script>
        `;

        const enhancedHtml = `<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8">
    <base href="${baseHref}">
    <title>${title.replace(/</g, '&lt;')} - ${compName.replace(/</g, '&lt;')}</title>
    <link rel="stylesheet" href="${faUrl}">
    <style>${innerStyles}</style>
    ${previewBarCss}
</head>
<body>
    ${previewBarHtml}
    ${innerBody}
    ${previewScript}
</body>
</html>`;

        printWindow.document.open();
        printWindow.document.write(enhancedHtml);
        printWindow.document.close();
        printWindow.focus();
    },

    exportExcel: function() {
        const activePane = document.querySelector('.plm-tab-pane.active');
        const table = activePane ? activePane.querySelector('table') : document.getElementById('plm_preview_table');
        if (!table) {
            alert("No data table found to export.");
            return;
        }

        let csv = [];
        const rows = table.querySelectorAll('tr');
        rows.forEach(r => {
            let rowData = [];
            const cols = r.querySelectorAll('th, td');
            cols.forEach(c => {
                const inp = c.querySelector('input:not([type="checkbox"]):not([type="radio"])');
                const rawVal = inp ? inp.value : c.innerText;
                let text = String(rawVal || '').replace(/(\r\n|\n|\r)/gm, ' ').replace(/"/g, '""').trim();
                rowData.push(`"${text}"`);
            });
            if (rowData.length > 0) csv.push(rowData.join(','));
        });

        const csvContent = 'data:text/csv;charset=utf-8,\uFEFF' + encodeURIComponent(csv.join('\n'));
        const link = document.createElement('a');
        link.setAttribute('href', csvContent);
        link.setAttribute('download', `Price_List_Export_${Date.now()}.csv`);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    },

    // ==========================================
    // QR CODE DATA URL GENERATOR (OFFLINE LOCAL VIA QRCODE.MIN.JS)
    // ==========================================
    generateQrDataUrl: function(text) {
        if (!text) return '';
        const cleanText = String(text).trim();
        if (typeof QRCode !== 'undefined') {
            try {
                const tempDiv = document.createElement('div');
                tempDiv.style.position = 'absolute';
                tempDiv.style.left = '-9999px';
                tempDiv.style.top = '-9999px';
                document.body.appendChild(tempDiv);

                // Level L gives larger, ultra-scannable blocks with rapid camera recognition
                new QRCode(tempDiv, {
                    text: cleanText,
                    width: 256,
                    height: 256,
                    colorDark: "#000000",
                    colorLight: "#ffffff",
                    correctLevel: QRCode.CorrectLevel.L
                });

                let dataUrl = '';
                const canvas = tempDiv.querySelector('canvas');
                if (canvas && typeof canvas.toDataURL === 'function') {
                    // Standard QR specification requires a 4-module Quiet Zone (white margin).
                    // Adding a 20px pure white margin around the QR code allows scanners to detect finder targets instantly!
                    const margin = 20;
                    const finalCanvas = document.createElement('canvas');
                    finalCanvas.width = canvas.width + (margin * 2);
                    finalCanvas.height = canvas.height + (margin * 2);
                    const ctx = finalCanvas.getContext('2d');
                    ctx.fillStyle = '#ffffff';
                    ctx.fillRect(0, 0, finalCanvas.width, finalCanvas.height);
                    ctx.drawImage(canvas, margin, margin);
                    dataUrl = finalCanvas.toDataURL('image/png');
                } else {
                    const img = tempDiv.querySelector('img');
                    if (img && img.src && img.src.startsWith('data:image')) {
                        dataUrl = img.src;
                    }
                }
                document.body.removeChild(tempDiv);
                if (dataUrl) return dataUrl;
            } catch (e) {
                console.warn('PriceListManagementModule: QR generation error:', e);
            }
        }
        return `https://api.qrserver.com/v1/create-qr-code/?size=250x250&margin=4&data=${encodeURIComponent(cleanText)}`;
    },

    // ==========================================
    // 1-CLICK DIRECT WHATSAPP & EMAIL SHARING
    // ==========================================
    cleanPhone: function(phone) {
        if (!phone) return '';
        let p = String(phone).replace(/\D/g, '');
        if (p.startsWith('0092')) p = p.substring(2);
        else if (p.startsWith('0')) p = '92' + p.substring(1);
        else if (p.length === 10 && p.startsWith('3')) p = '92' + p;
        return p;
    },

    formatShareText: function({ companyName, companyAddr, companyPhone, date, customerName, items, isCustomerSpecific }) {
        let msg = `*PRICE LIST - ${companyName.toUpperCase()}*\n`;
        msg += `📅 Date: ${date}\n`;
        if (customerName) {
            msg += `👤 Customer: ${customerName}\n`;
        }
        if (isCustomerSpecific) {
            msg += `🏷️ Type: Customer Negotiated Special Rates\n`;
        }
        msg += `------------------------------------------\n`;

        items.forEach((item, idx) => {
            const name = item.item_name || item.name || '';
            const size = item.size ? ` (${item.size})` : '';
            const rate = parseFloat(item.custom_price !== undefined ? item.custom_price : (item.selling_price || 0));
            const ctn = parseFloat(item.pcs_per_carton || item.qty_per_piece || item.carton || 0);
            const rateCtn = ctn > 0 ? (rate * ctn) : 0;

            msg += `${idx + 1}. *${name}*${size}\n`;
            msg += `   • Rate: Rs ${rate.toLocaleString(undefined, {minimumFractionDigits: 0, maximumFractionDigits: 2})} / Pcs`;
            if (ctn > 0) {
                msg += ` | Ctn: ${ctn} Pcs (Rs ${rateCtn.toLocaleString(undefined, {minimumFractionDigits: 0, maximumFractionDigits: 0})})`;
            }
            msg += `\n`;
        });

        msg += `------------------------------------------\n`;
        msg += `⚠️ All prices are subject to change without prior notice.\n`;
        if (companyAddr || companyPhone) {
            msg += `📍 ${companyAddr} ${companyPhone ? '| ' + companyPhone : ''}\n`;
        }
        const currentUrl = window.location.href.split('#')[0].split('?')[0];
        const dirUrl = currentUrl.substring(0, currentUrl.lastIndexOf('/') + 1);
        msg += `🌐 View Online Catalog: ${dirUrl}catalog.php\n`;
        return msg;
    },

    sendWhatsApp: function(phone, message) {
        let targetPhone = this.cleanPhone(phone);
        if (!targetPhone) {
            const promptVal = prompt("Customer WhatsApp number enter karein (e.g. 03001234567):", "");
            if (promptVal === null) return;
            targetPhone = this.cleanPhone(promptVal);
        }

        const url = targetPhone
            ? `https://api.whatsapp.com/send?phone=${targetPhone}&text=${encodeURIComponent(message)}`
            : `https://api.whatsapp.com/send?text=${encodeURIComponent(message)}`;
        window.open(url, '_blank');
    },

    sendEmail: function(email, subject, body) {
        let targetEmail = email ? String(email).trim() : '';
        if (!targetEmail) {
            const promptVal = prompt("Customer Email address enter karein:", "");
            if (promptVal === null) return;
            targetEmail = String(promptVal).trim();
        }

        const mailtoUrl = `mailto:${encodeURIComponent(targetEmail)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
        window.location.href = mailtoUrl;
    },

    ensureHtml2Pdf: async function() {
        if (window.html2canvas || window.html2pdf) return true;
        return new Promise((resolve) => {
            const s = document.createElement('script');
            s.src = 'assets/js/html2pdf.bundle.min.js';
            s.onload = () => resolve(true);
            s.onerror = () => {
                const cdn = document.createElement('script');
                cdn.src = 'https://cdnjs.cloudflare.com/ajax/libs/html2pdf.js/0.10.1/html2pdf.bundle.min.js';
                cdn.onload = () => resolve(true);
                cdn.onerror = () => resolve(false);
                document.head.appendChild(cdn);
            };
            document.head.appendChild(s);
        });
    },

    currentSharedImage: null,

    generatePriceListImage: async function(opts) {
        await this.ensureHtml2Pdf();

        const co = this.meta?.company || {};
        const compName = co.name || 'SOFTIFYX ERP';
        const compAddr = co.address || '';
        const compPhone = co.phone ? `Tel: ${co.phone}` : '';
        const compLogo = co.logo_data || '';
        const displayDate = opts.date || new Date().toISOString().slice(0, 10);
        const customerName = opts.customerName || '';
        const customerCode = opts.customerCode || '';
        const items = opts.items || [];
        const isCust = !!opts.isCustomerSpecific;

        // Create container element
        const container = document.createElement('div');
        container.style.cssText = `
            position: fixed;
            left: -9999px;
            top: 0;
            width: 800px;
            background: #ffffff;
            color: #0f172a;
            font-family: Arial, "Helvetica Neue", Helvetica, sans-serif;
            padding: 24px 28px;
            box-sizing: border-box;
            z-index: -999;
        `;

        if (opts.customInnerHtml) {
            container.innerHTML = opts.customInnerHtml;
        } else {
        // Table Rows HTML
        let tableRowsHtml = '';
        items.forEach((it, idx) => {
            const name = it.item_name || '-';
            const brand = it.brand_name || '-';
            const size = it.size || '-';
            const unit = it.unit || 'Pcs';
            const rate = parseFloat(isCust ? (it.custom_price || 0) : (it.selling_price || it.general_price || 0)).toFixed(2);
            const genRate = parseFloat(it.general_price || it.selling_price || 0).toFixed(2);
            const diff = isCust ? (parseFloat(it.custom_price || 0) - parseFloat(it.general_price || 0)) : 0;
            const diffText = diff > 0 ? `+${diff.toFixed(2)}` : (diff < 0 ? diff.toFixed(2) : '-');
            const diffColor = diff > 0 ? '#15803d' : (diff < 0 ? '#dc2626' : '#64748b');

            const bg = idx % 2 === 0 ? '#ffffff' : '#f8fafc';
            tableRowsHtml += `
                <tr style="background:${bg}; border-bottom:1px solid #e2e8f0; font-size:11.5px;">
                    <td style="padding:6px 8px; text-align:center; color:#64748b;">${idx + 1}</td>
                    <td style="padding:6px 8px; font-weight:700; color:#0f172a;">${name}</td>
                    <td style="padding:6px 8px; color:#1e40af; font-weight:600;">${brand}</td>
                    <td style="padding:6px 8px; color:#475569; text-align:center;">${size !== '-' ? size : unit}</td>
                    <td style="padding:6px 8px; text-align:right; font-weight:800; color:#15803d; font-size:12.5px;">Rs. ${rate}</td>
                    ${isCust ? `<td style="padding:6px 8px; text-align:right; font-weight:700; color:${diffColor}; font-size:11px;">${diffText}</td>` : ''}
                </tr>
            `;
        });

        container.innerHTML = `
            <div style="border: 2px solid #cbd5e1; border-radius: 8px; overflow: hidden; background: #ffffff; padding: 12px;">
                ${this.buildExecutiveHeaderHtml({
                    compName,
                    compDeals: co.deals_in || '',
                    compLogo,
                    displayDate,
                    titleSuffix: opts.titleSuffix || (customerName ? `- ${customerName}` : ''),
                    bannerStyle: opts.bannerStyle || 'pipes_fittings'
                })}

                ${customerName ? `
                <!-- Customer Sub-banner -->
                <div style="background: #f1f5f9; padding: 8px 16px; border: 1px solid #cbd5e1; border-radius: 4px; margin-bottom: 8px; display: flex; justify-content: space-between; align-items: center;">
                    <div>
                        <span style="font-size: 11px; color: #64748b; font-weight: 700; text-transform: uppercase;">Customer:</span>
                        <span style="font-size: 13.5px; color: #0f172a; font-weight: 800; margin-left: 6px;">${customerName}</span>
                        ${customerCode ? `<span style="font-size: 10.5px; background: #e2e8f0; color: #334155; padding: 2px 7px; border-radius: 4px; font-weight: 700; margin-left: 8px;">${customerCode}</span>` : ''}
                    </div>
                    <div style="font-size: 11px; color: #ea580c; font-weight: 800;">
                        ${items.length} ${items.length === 1 ? 'Item' : 'Items'} Listed
                    </div>
                </div>
                ` : ''}

                <!-- Items Table -->
                <div>
                    <table style="width: 100%; border-collapse: collapse; font-family: inherit;">
                        <thead>
                            <tr style="background: #ea580c; color: #ffffff; font-size: 11.5px; text-align: left;">
                                <th style="padding: 7px 8px; width: 35px; text-align: center; border-radius: 4px 0 0 0;">#</th>
                                <th style="padding: 7px 8px;">Item Description</th>
                                <th style="padding: 7px 8px; width: 130px;">Brand</th>
                                <th style="padding: 7px 8px; width: 90px; text-align: center;">Size / Unit</th>
                                <th style="padding: 7px 8px; width: 110px; text-align: right;">${isCust ? 'Custom Rate' : 'Rate (Rs.)'}</th>
                                ${isCust ? `<th style="padding: 7px 8px; width: 80px; text-align: right; border-radius: 0 4px 0 0;">Diff</th>` : ''}
                            </tr>
                        </thead>
                        <tbody>
                            ${tableRowsHtml}
                        </tbody>
                    </table>
                </div>

                <!-- Footer -->
                ${this.buildExecutiveFooterHtml({
                    compName,
                    compAddr,
                    compPhone
                })}
            </div>
        `;
        }

        document.body.appendChild(container);

        try {
            let canvas = null;
            if (window.html2canvas) {
                canvas = await window.html2canvas(container, {
                    scale: 2,
                    useCORS: true,
                    logging: false,
                    backgroundColor: '#ffffff'
                });
            } else if (window.html2pdf) {
                canvas = await window.html2pdf().from(container).set({
                    html2canvas: { scale: 2, useCORS: true, logging: false }
                }).toCanvas().get('canvas');
            }

            if (!canvas) throw new Error("Could not initialize canvas");

            const jpgDataUrl = canvas.toDataURL('image/jpeg', 0.92);
            document.body.removeChild(container);

            // Upload image to server
            let fileUrl = '';
            const rawFileName = `price_list_${customerName ? customerName.replace(/\s+/g, '_') : 'general'}`;
            try {
                const uploadRes = await fetch(`api/price_management.php?action=save_price_image&company_id=${this.getCompanyId()}`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        image_base64: jpgDataUrl,
                        file_name: rawFileName
                    })
                });
                const uploadData = await uploadRes.json();
                if (uploadData.status === 'success') {
                    fileUrl = uploadData.file_url;
                }
            } catch(upErr) {
                console.warn("Upload price image failed:", upErr);
            }

            return {
                jpgDataUrl,
                fileUrl,
                canvas,
                fileName: rawFileName,
                customerName,
                displayDate
            };
        } catch(err) {
            if (container.parentNode) document.body.removeChild(container);
            throw err;
        }
    },

    showImageShareModal: function(title, dateStr) {
        const modal = document.getElementById('plm_share_image_modal');
        const img = document.getElementById('plm_share_preview_img');
        const info = document.getElementById('plm_share_modal_info');
        if (!modal || !img || !this.currentSharedImage) return;

        img.src = this.currentSharedImage.jpgDataUrl;
        if (info) {
            info.innerHTML = `Price list image for <strong>${title}</strong> (${dateStr}) has been generated.`;
        }
        modal.style.display = 'flex';
    },

    downloadCurrentImage: function() {
        if (!this.currentSharedImage || !this.currentSharedImage.jpgDataUrl) return;
        const a = document.createElement('a');
        a.href = this.currentSharedImage.jpgDataUrl;
        a.download = this.currentSharedImage.fileName || 'Price_List.jpg';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
    },

    copyCurrentImageToClipboard: function(showNotice = true) {
        if (!this.currentSharedImage || !this.currentSharedImage.canvas) return;
        try {
            this.currentSharedImage.canvas.toBlob(blob => {
                if (blob && navigator.clipboard && window.ClipboardItem) {
                    navigator.clipboard.write([
                        new ClipboardItem({ 'image/png': blob })
                    ]).then(() => {
                        if (showNotice) alert("Image clipboard par copy ho chuki hai! WhatsApp chat mein direct Ctrl + V kar k paste karein.");
                    }).catch(err => {
                        console.warn("Clipboard copy error:", err);
                    });
                }
            }, 'image/png');
        } catch(e) {
            console.warn("toBlob error:", e);
        }
    },

    openWhatsAppWithCurrentImage: function() {
        if (!this.currentSharedImage) return;
        const img = this.currentSharedImage;
        const comp = this.meta?.company || {};
        const compName = comp.name || 'SOFTIFYX ERP';

        let msg = `*${compName}*\n`;
        msg += `📋 *Official Price List - ${img.customerName || 'General'}*\n`;
        msg += `📅 Date: ${img.date}\n\n`;
        if (img.fileUrl) {
            msg += `🖼️ *View / Download Image (JPG):*\n${img.fileUrl}\n\n`;
        }
        msg += `💡 *Note:* Price List image clipboard par copy ho chuki hai, aap chat mein direct *Ctrl + V* kar k bhi send kar sakte hain!`;

        this.sendWhatsApp(img.phone, msg);
    },

    openEmailWithCurrentImage: function() {
        if (!this.currentSharedImage) return;
        const img = this.currentSharedImage;
        const comp = this.meta?.company || {};
        const compName = comp.name || 'SOFTIFYX ERP';

        const subject = `Price List - ${compName}${img.customerName ? ' - ' + img.customerName : ''}`;
        let body = `Dear ${img.customerName || 'Customer'},\n\nPlease find our official Price List dated ${img.date}.\n\n`;
        if (img.fileUrl) {
            body += `View / Download Price List Image (JPG):\n${img.fileUrl}\n\n`;
        }
        body += `Regards,\n${compName}`;

        this.sendEmail(img.email, subject, body);
    },

    shareCustomerPriceList: async function(channel, specificCustId) {
        const custId = specificCustId || document.getElementById('plm_cust_list_filter')?.value || '';
        const brandId = document.getElementById('plm_cust_brand_filter')?.value || '';

        if (!custId) {
            alert("Barahe karam pehly Customer select karein jinki Price List bhejna chahty han.");
            return;
        }

        const countEl = document.getElementById('plm_cust_count');
        const origCountText = countEl ? countEl.innerText : '';
        if (countEl) countEl.innerText = '⏳ Generating Image (JPG)...';

        try {
            let url = `api/price_management.php?action=get_customer_price_list&company_id=${this.getCompanyId()}&customer_id=${custId}`;
            if (brandId && brandId !== 'all_items') url += `&brand_id=${brandId}`;
            const res = await fetch(url);
            const data = await res.json();

            if (data.status !== 'success' || !data.customer_prices || data.customer_prices.length === 0) {
                alert("Is customer k leye koe customized price list dastiyab nahi hy.");
                if (countEl) countEl.innerText = origCountText;
                return;
            }

            const items = data.customer_prices;
            const firstItem = items[0] || {};
            const customerName = firstItem.customer_name || 'Valued Customer';
            const customerCode = firstItem.customer_code || '';
            const customerPhone = firstItem.customer_phone || '';
            const customerEmail = firstItem.customer_email || '';
            const dateStr = data.latest_rate_date || new Date().toISOString().slice(0, 10);

            // Generate High Quality Print-like JPG Image
            const imgRes = await this.generatePriceListImage({
                customerName: customerName,
                customerCode: customerCode,
                items: items,
                isCustomerSpecific: true,
                date: dateStr
            });

            // Store current shared image info
            this.currentSharedImage = {
                jpgDataUrl: imgRes.jpgDataUrl,
                fileUrl: imgRes.fileUrl,
                fileName: `Price_List_${customerName.replace(/[^a-zA-Z0-9_-]/g, '_')}_${dateStr}.jpg`,
                canvas: imgRes.canvas,
                phone: customerPhone,
                email: customerEmail,
                customerName: customerName,
                date: dateStr
            };

            // Copy to clipboard
            this.copyCurrentImageToClipboard(false);

            // Trigger immediate action according to channel
            if (channel === 'whatsapp') {
                this.openWhatsAppWithCurrentImage();
            } else if (channel === 'email') {
                this.openEmailWithCurrentImage();
            }

            // Also show the preview modal so user can download JPG or re-copy anytime
            this.showImageShareModal(customerName, dateStr);

        } catch(e) {
            console.error("shareCustomerPriceList error:", e);
            alert("Price list image generate karny men error pesh aya: " + e.message);
        } finally {
            if (countEl) countEl.innerText = origCountText;
        }
    },

    shareGeneralPriceList: async function(channel) {
        const tier = document.getElementById('plm_gen_tier_filter')?.value || 'General';
        const catId = document.getElementById('plm_gen_cat_filter')?.value || '';
        const brandId = document.getElementById('plm_gen_brand_filter')?.value || '';

        try {
            let url = `api/price_management.php?action=get_general_price_list&company_id=${this.getCompanyId()}&tier=${encodeURIComponent(tier)}`;
            if (catId) url += `&category_id=${catId}`;
            if (brandId) url += `&brand_id=${brandId}`;
            const res = await fetch(url);
            const data = await res.json();

            if (data.status !== 'success' || !data.items || data.items.length === 0) {
                alert(`${tier} price list men koe items mojod nahi han.`);
                return;
            }

            const items = data.items;
            const dateStr = data.latest_rate_date || new Date().toISOString().slice(0, 10);
            const tierTitle = `${tier} Price List`;

            const imgRes = await this.generatePriceListImage({
                customerName: tier === 'General' ? '' : tierTitle,
                items: items,
                isCustomerSpecific: false,
                date: dateStr
            });

            this.currentSharedImage = {
                jpgDataUrl: imgRes.jpgDataUrl,
                fileUrl: imgRes.fileUrl,
                fileName: `${tier.replace(/[^a-zA-Z0-9_-]+/g, '_')}_Price_List_${dateStr}.jpg`,
                canvas: imgRes.canvas,
                phone: '',
                email: '',
                customerName: tierTitle,
                date: dateStr
            };

            this.copyCurrentImageToClipboard(false);

            if (channel === 'whatsapp') {
                this.openWhatsAppWithCurrentImage();
            } else {
                this.openEmailWithCurrentImage();
            }

            this.showImageShareModal(tierTitle, dateStr);

        } catch(e) {
            console.error("shareGeneralPriceList error:", e);
            alert("General price list image generate karny men error pesh aya: " + e.message);
        }
    },

    shareFromPrintModal: async function(channel) {
        const format = document.getElementById('plm_print_format')?.value || 'catalog';
        const priceType = document.getElementById('plm_print_price_type')?.value || 'general';
        const custId = document.getElementById('plm_print_cust_select')?.value || '';
        const brandId = document.getElementById('plm_print_brand_select')?.value || '';
        const catId = document.getElementById('plm_print_cat_select')?.value || '';

        if (priceType === 'customer' && !custId) {
            alert("Barahe karam Customer select karein.");
            return;
        }

        try {
            let items = [];
            let customerName = '';
            let customerCode = '';
            let customerPhone = '';
            let customerEmail = '';
            let apiRateDate = '';

            if (priceType === 'customer') {
                let url = `api/price_management.php?action=get_customer_price_list&company_id=${this.getCompanyId()}&customer_id=${custId}`;
                if (brandId && format !== 'class_matrix') url += `&brand_id=${brandId}`;
                const res = await fetch(url);
                const data = await res.json();
                if (data.status === 'success') {
                    items = data.customer_prices || [];
                    if (items.length > 0) {
                        customerName = items[0].customer_name || '';
                        customerCode = items[0].customer_code || '';
                        customerPhone = items[0].customer_phone || '';
                        customerEmail = items[0].customer_email || '';
                    }
                    apiRateDate = data.latest_rate_date || '';
                }
            } else {
                const shareTier = priceType === 'retailer' ? 'Retailer' : (priceType === 'dealer_wholesaler' ? 'Dealer / Wholesaler' : 'General');
                let url = `api/price_management.php?action=get_general_price_list&company_id=${this.getCompanyId()}&tier=${encodeURIComponent(shareTier)}`;
                if (catId && format !== 'class_matrix') url += `&category_id=${catId}`;
                if (brandId && format !== 'class_matrix') url += `&brand_id=${brandId}`;
                const res = await fetch(url);
                const data = await res.json();
                if (data.status === 'success') {
                    items = data.items || [];
                    apiRateDate = data.latest_rate_date || '';
                    if (shareTier !== 'General') customerName = `${shareTier} Price List`;
                }
            }

            if (items.length === 0) {
                alert("Muntakhib criteria k mutabiq koe items nahi milay.");
                return;
            }

            const dateStr = apiRateDate || document.getElementById('plm_print_date')?.value || new Date().toISOString().slice(0, 10);
            let customInnerHtml = '';
            if (format === 'class_matrix') {
                const co = this.meta?.company || {};
                const matrixHeading = (document.getElementById('plm_matrix_heading')?.value || '').trim() || 'BSS-3505';
                const matrixTerms = (document.getElementById('plm_matrix_terms')?.value || '').trim() || 'Rates are Ex-Factory | Subject to change whenever market rates change.';
                const checkedBrandIds = Array.from(document.querySelectorAll('#plm_matrix_brands_box .plm-matrix-brand-cb:checked')).map(cb => String(cb.value));
                const tierBadge = priceType === 'customer'
                    ? (customerName ? `Customer: ${customerName}` : 'Customer Negotiated')
                    : (priceType === 'retailer' ? 'Retailer Rate List' : (priceType === 'dealer_wholesaler' ? 'Dealer / Wholesaler Rate List' : 'General Rate List'));
                customInnerHtml = this.buildClassMatrixSheetHtml(items, {
                    matrixHeading,
                    matrixTerms,
                    checkedBrandIds,
                    tierBadge,
                    brandId,
                    catId,
                    compName: co.name || 'SOFTIFYX ERP',
                    compAddr: co.address || '',
                    compPhone: co.phone ? `Tel: ${co.phone}` : '',
                    compLogo: co.logo_data || '',
                    displayDate: dateStr,
                    forImage: true
                });
            }

            const imgRes = await this.generatePriceListImage({
                customerName: customerName,
                customerCode: customerCode,
                items: items,
                isCustomerSpecific: (priceType === 'customer'),
                date: dateStr,
                customInnerHtml: customInnerHtml
            });

            this.currentSharedImage = {
                jpgDataUrl: imgRes.jpgDataUrl,
                fileUrl: imgRes.fileUrl,
                fileName: `Price_List_${customerName ? customerName.replace(/[^a-zA-Z0-9_-]/g, '_') : 'General'}_${dateStr}.jpg`,
                canvas: imgRes.canvas,
                phone: customerPhone,
                email: customerEmail,
                customerName: customerName || 'General Price List',
                date: dateStr
            };

            this.copyCurrentImageToClipboard(false);

            if (channel === 'whatsapp') {
                this.openWhatsAppWithCurrentImage();
            } else {
                this.openEmailWithCurrentImage();
            }

            this.showImageShareModal(customerName || 'General Price List', dateStr);

        } catch(e) {
            console.error("shareFromPrintModal error:", e);
            alert("Price list image generate karny men error pesh aya: " + e.message);
        }
    },

    enhanceAllSelects: function() {
        const container = document.getElementById('priceListMgmtContainer');
        if (!container) return;

        container.querySelectorAll('select').forEach(selectEl => {
            if (selectEl.dataset.plmEnhanced === '1') return;
            selectEl.dataset.plmEnhanced = '1';

            const dd = document.createElement('div');
            dd.className = 'custom-select-dropdown';
            dd.dataset.selectId = selectEl.id;
            // Preserve width or flex from original select
            if (selectEl.style.width) dd.style.width = selectEl.style.width;
            else if (selectEl.style.flex) dd.style.flex = selectEl.style.flex;
            else dd.style.width = '100%';

            const trigger = document.createElement('div');
            trigger.className = 'custom-select-trigger';
            trigger.tabIndex = 0;
            if (selectEl.style.fontWeight) trigger.style.fontWeight = selectEl.style.fontWeight;
            if (selectEl.style.color) trigger.style.color = selectEl.style.color;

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

            const obs = new MutationObserver(rebuild);
            obs.observe(selectEl, { childList: true });
            selectEl.addEventListener('change', () => this.syncCustomSelect(dd, selectEl));

            trigger.addEventListener('click', (e) => {
                e.stopPropagation();
                const wasOpen = dd.classList.contains('open');
                container.querySelectorAll('.custom-select-dropdown.open').forEach(o => o.classList.remove('open'));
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
        const container = document.getElementById('priceListMgmtContainer');
        if (!container) return;
        container.querySelectorAll('.custom-select-dropdown').forEach(dd => {
            const selectEl = document.getElementById(dd.dataset.selectId);
            this.syncCustomSelect(dd, selectEl);
        });
    }
};

// Global click-outside listener to close Customer Search & Custom Select Dropdowns
document.addEventListener('click', function(e) {
    if (!e.target.closest('.custom-select-dropdown')) {
        document.querySelectorAll('#priceListMgmtContainer .custom-select-dropdown.open').forEach(dd => {
            dd.classList.remove('open');
        });
    }
    if (!e.target.closest('#plm_cust_search_input') && !e.target.closest('#plm_cust_search_dropdown')) {
        const d1 = document.getElementById('plm_cust_search_dropdown');
        if (d1) d1.style.display = 'none';
    }
    if (!e.target.closest('#plm_modal_cust_search') && !e.target.closest('#plm_modal_cust_dropdown')) {
        const d2 = document.getElementById('plm_modal_cust_dropdown');
        if (d2) d2.style.display = 'none';
    }
    if (!e.target.closest('#plm_print_cust_search') && !e.target.closest('#plm_print_cust_dropdown')) {
        const d3 = document.getElementById('plm_print_cust_dropdown');
        if (d3) d3.style.display = 'none';
    }
});


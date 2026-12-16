/**
 * Softifyx ERP - Monthly Inventory Closing & Physical Stock Audit Module
 * Features:
 * - Real-time Multi-ledger System Stock Calculation
 * - Physical Godown Stock Comparison & Variance Detection
 * - 1-Click Auto Stock Adjustment (Wastage / Gain Reconciliation)
 * - 4-Layer Security Protection (Role, Date Guard, Master PIN, Confirmation Word)
 * - Printable Stock-Taking Count Sheet for Storekeepers
 * - Historical Closed Months Archive & Emergency Re-Open
 */

(function(window) {
    'use strict';

    const MonthlyClosingModule = {
        data: {
            items: [],
            summary: {},
            periodMonth: '',
            periodLabel: '',
            closingPolicy: 'continuous',
            isClosed: false,
            closedInfo: null
        },

        init: function() {
            this.setupCustomDropdowns();
            const mInput = document.getElementById('micSelectMonth');
            if (mInput && !mInput.value) {
                const now = new Date();
                const yr = now.getFullYear();
                const mo = String(now.getMonth() + 1).padStart(2, '0');
                mInput.value = `${yr}-${mo}`;
            }
            const clearSearchAutofill = () => {
                const sInp = document.getElementById('micSearchInput');
                if (sInp && document.activeElement !== sInp && sInp.value) {
                    sInp.value = '';
                }
            };
            clearSearchAutofill();
            setTimeout(clearSearchAutofill, 150);
            setTimeout(clearSearchAutofill, 500);
            this.loadMonthPreview();
        },

        loadMonthPreview: async function() {
            const mInput = document.getElementById('micSelectMonth');
            const periodMonth = mInput ? mInput.value : '';
            if (!periodMonth) return;

            const session = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
            const companyId = session.company_id || 1;

            const tbody = document.getElementById('micItemsTbody');
            if (tbody) {
                tbody.innerHTML = `
                    <tr>
                        <td colspan="14" style="text-align: center; padding: 40px; color: #94a3b8;">
                            <i class="fas fa-spinner fa-spin" style="font-size: 20px;"></i><br><br>
                            Calculating Inventory Balances for ${periodMonth}...
                        </td>
                    </tr>
                `;
            }

            try {
                const res = await fetch(`api/monthly_inventory_closing.php?action=get_preview&period_month=${periodMonth}&company_id=${companyId}&_cb=${Date.now()}`);
                if (!res.ok) throw new Error('Failed to load audit preview');
                const result = await res.json();

                if (result.status === 'success') {
                    this.data.items = result.items || [];
                    this.data.summary = result.summary || {};
                    this.data.periodMonth = result.period_month;
                    this.data.periodLabel = result.period_label;
                    this.data.closingPolicy = result.closing_policy || localStorage.getItem('softifyx_inventory_closing_policy') || 'continuous';
                    localStorage.setItem('softifyx_inventory_closing_policy', this.data.closingPolicy);
                    this.data.isClosed = result.is_closed;
                    this.data.closedInfo = result.closed_info || null;

                    this.renderUI();
                } else {
                    alert('Error: ' + result.message);
                }
            } catch(e) {
                console.error('loadMonthPreview error:', e);
                if (tbody) tbody.innerHTML = `<tr><td colspan="14" style="text-align: center; color: #dc2626; padding: 25px;">Failed to load data: ${e.message}</td></tr>`;
            }
        },

        refreshPreview: async function(btnEl) {
            const btn = btnEl || document.getElementById('micBtnRefresh');
            const origHtml = btn ? btn.innerHTML : '';
            if (btn) {
                btn.disabled = true;
                btn.innerHTML = '<i class="fas fa-sync-alt fa-spin"></i> Refreshing...';
            }
            try {
                await this.loadMonthPreview();
            } finally {
                if (btn) {
                    btn.disabled = false;
                    btn.innerHTML = origHtml || '<i class="fas fa-sync-alt"></i> Refresh';
                }
            }
        },

        renderUI: function() {
            const isClosed = this.data.isClosed;
            const policy = this.data.closingPolicy || 'continuous';
            const statusBadge = document.getElementById('micMonthStatusBadge');
            const policyBadge = document.getElementById('micPolicyBadge');
            const btnClose = document.getElementById('micBtnOpenCloseModal');
            const btnReopen = document.getElementById('micBtnReopenMonth');
            const btnAutoMatch = document.getElementById('micBtnAutoMatch');

            if (policyBadge) {
                if (policy === 'monthly') {
                    policyBadge.style.background = '#e0f2fe';
                    policyBadge.style.color = '#0369a1';
                    policyBadge.style.border = '1px solid #7dd3fc';
                    policyBadge.innerHTML = `<i class="fas fa-calendar-check"></i> Policy: Monthly Closing`;
                } else if (policy === 'annual') {
                    policyBadge.style.background = '#fef3c7';
                    policyBadge.style.color = '#92400e';
                    policyBadge.style.border = '1px solid #fcd34d';
                    policyBadge.innerHTML = `<i class="fas fa-calendar-alt"></i> Policy: Annual Closing Only`;
                } else {
                    policyBadge.style.background = '#f1f5f9';
                    policyBadge.style.color = '#475569';
                    policyBadge.style.border = '1px solid #cbd5e1';
                    policyBadge.innerHTML = `<i class="fas fa-sync-alt"></i> Policy: Continuous Live Stock`;
                }
            }

            if (statusBadge) {
                if (isClosed) {
                    const info = this.data.closedInfo;
                    const by = info ? (info.closed_by || 'Admin') : 'Admin';
                    statusBadge.style.background = '#eef2ff';
                    statusBadge.style.color = '#3730a3';
                    statusBadge.style.border = '1px solid #c7d2fe';
                    statusBadge.innerHTML = `<i class="fas fa-lock"></i> Closed & Locked by ${by}`;
                } else {
                    statusBadge.style.background = '#f0fdf4';
                    statusBadge.style.color = '#166534';
                    statusBadge.style.border = '1px solid #bbf7d0';
                    statusBadge.innerHTML = `<i class="fas fa-unlock"></i> Open for Audit`;
                }
            }

            if (btnClose) btnClose.style.display = isClosed ? 'none' : 'flex';
            if (btnReopen) btnReopen.style.display = isClosed ? 'flex' : 'none';
            if (btnAutoMatch) btnAutoMatch.style.display = isClosed ? 'none' : 'flex';

            this.renderTable();
            this.filterTable();
            this.updateKPIs();
        },

        roundUnitVal: function(val, decimals = 2) {
            const n = Number(val) || 0;
            const factor = Math.pow(10, decimals);
            const r = Math.round(n * factor) / factor;
            return Number.isInteger(r) ? r : Number(r.toFixed(decimals));
        },

        ensurePhysicalUnits: function(it) {
            if (!it) return;
            const sysQty = Number(it.system_stock) || 0;
            const sysCtn = Number(it.system_stock_ctn) || 0;
            const sysPcs = Number(it.system_stock_pcs) || 0;
            const sysKgs = Number(it.system_stock_kgs) || 0;

            if (it.physical_stock === undefined) {
                it.physical_stock = sysQty;
                it.physical_stock_ctn = sysCtn;
                it.physical_stock_pcs = sysPcs;
                it.physical_stock_kgs = sysKgs;
                return;
            }

            // When physical still equals system (or was not edited), copy exact system unit columns
            if (Math.abs((Number(it.physical_stock) || 0) - sysQty) < 0.0001) {
                if (it.physical_stock_ctn === undefined) it.physical_stock_ctn = sysCtn;
                if (it.physical_stock_pcs === undefined) it.physical_stock_pcs = sysPcs;
                if (it.physical_stock_kgs === undefined) it.physical_stock_kgs = sysKgs;
                if (it.physical_stock_ctn !== undefined && it.physical_stock_pcs !== undefined && it.physical_stock_kgs !== undefined) {
                    return;
                }
            }

            if (it.physical_stock_ctn === undefined || it.physical_stock_pcs === undefined || it.physical_stock_kgs === undefined) {
                const phys = Number(it.physical_stock) || 0;
                const grp = it.group || 'Others';
                const u = (it.unit || '').toLowerCase();
                const wt = Number(it.unit_weight) || 0;
                const ctnSize = Number(it.carton_size) || 0;

                if (grp === 'Fittings') {
                    it.physical_stock_pcs = phys;
                    it.physical_stock_ctn = ctnSize > 0 ? this.roundUnitVal(phys / ctnSize, 2) : 0;
                    it.physical_stock_kgs = wt > 0 ? this.roundUnitVal(phys * wt, 2) : 0;
                } else if (grp === 'PVC Pipes') {
                    it.physical_stock_ctn = 0;
                    if (u.includes('pc')) {
                        it.physical_stock_pcs = phys;
                        it.physical_stock_kgs = wt > 0 ? this.roundUnitVal(phys * wt, 2) : 0;
                    } else {
                        it.physical_stock_kgs = phys;
                        it.physical_stock_pcs = wt > 0 ? this.roundUnitVal(phys / wt, 2) : 0;
                    }
                } else if (grp === 'Raw Material') {
                    const packSize = wt > 0 ? wt : (it.packing_type === 'Drum' ? 200 : 25);
                    it.physical_stock_pcs = 0;
                    it.physical_stock_kgs = phys;
                    it.physical_stock_ctn = packSize > 0 ? this.roundUnitVal(phys / packSize, 2) : 0;
                } else {
                    if (u.includes('kg')) {
                        it.physical_stock_kgs = phys;
                        it.physical_stock_pcs = 0;
                        it.physical_stock_ctn = ctnSize > 1 ? this.roundUnitVal(phys / ctnSize, 2) : 0;
                    } else {
                        it.physical_stock_pcs = phys;
                        it.physical_stock_ctn = ctnSize > 1 ? this.roundUnitVal(phys / ctnSize, 2) : 0;
                        it.physical_stock_kgs = wt > 0 ? this.roundUnitVal(phys * wt, 2) : 0;
                    }
                }
            }
        },

        updateKPIs: function() {
            const selectedCat = document.getElementById('micCategoryFilter')?.value || 'all';

            let totalFactoryKgs = 0;
            let totalVal = 0;
            let totalPhysKgs = 0;

            let pipePcs = 0, pipeKgs = 0, pipePhysPcs = 0, pipePhysKgs = 0;
            let rawBags = 0, rawDrums = 0, rawKgs = 0, rawPhysKgs = 0, rawPhysBags = 0;
            let fitCtn = 0, fitPcs = 0, fitKgs = 0, fitPhysPcs = 0, fitPhysCtn = 0, fitPhysKgs = 0;

            this.data.items.forEach(it => {
                this.ensurePhysicalUnits(it);
                const sysQty = Number(it.system_stock) || 0;
                const sysCtn = Number(it.system_stock_ctn) || 0;
                const sysPcs = Number(it.system_stock_pcs) || 0;
                const sysKgs = Number(it.system_stock_kgs) || 0;
                const physQty = Number(it.physical_stock) || 0;
                const physCtn = Number(it.physical_stock_ctn) || 0;
                const physPcs = Number(it.physical_stock_pcs) || 0;
                const physKgs = Number(it.physical_stock_kgs) || 0;
                const rate = Number(it.avg_rate) || 0;
                const grp = it.group || 'Others';

                totalVal += this.computeItemClosingValue(it, physQty);

                if (grp === 'PVC Pipes') {
                    pipePcs += sysPcs;
                    pipeKgs += sysKgs;
                    totalFactoryKgs += sysKgs;

                    pipePhysPcs += physPcs;
                    pipePhysKgs += physKgs;
                    totalPhysKgs += physKgs;
                } else if (grp === 'Raw Material') {
                    if (it.packing_type === 'Drum') {
                        rawDrums += sysCtn;
                    } else {
                        rawBags += sysCtn;
                    }
                    rawKgs += sysKgs;
                    totalFactoryKgs += sysKgs;

                    rawPhysKgs += physKgs;
                    rawPhysBags += physCtn;
                    totalPhysKgs += physKgs;
                } else if (grp === 'Fittings') {
                    fitCtn += sysCtn;
                    fitPcs += sysPcs;
                    fitKgs += sysKgs;
                    totalFactoryKgs += sysKgs;

                    fitPhysPcs += physPcs;
                    fitPhysCtn += physCtn;
                    fitPhysKgs += physKgs;
                    totalPhysKgs += physKgs;
                } else {
                    totalFactoryKgs += sysKgs;
                    totalPhysKgs += physKgs;
                }
            });

            const kpiItems = document.getElementById('micKpiTotalItems');
            const kpiSysTitle = document.getElementById('micKpiSysTitle');
            const kpiSys = document.getElementById('micKpiSystemStock');
            const kpiUnits = document.getElementById('micKpiSystemUnits');
            const kpiPhysTitle = document.getElementById('micKpiPhysTitle');
            const kpiPhys = document.getElementById('micKpiPhysicalStock');
            const kpiPhysUnits = document.getElementById('micKpiPhysicalUnits');
            const kpiVar = document.getElementById('micKpiTotalVariance');
            const kpiVal = document.getElementById('micKpiStockValuation');

            if (kpiItems) kpiItems.textContent = this.data.items.length;

            if (selectedCat === 'PVC Pipes') {
                if (kpiSysTitle) kpiSysTitle.textContent = 'System Stock (PVC Pipes)';
                if (kpiSys) kpiSys.textContent = `${Number(pipePcs).toLocaleString('en-US', {maximumFractionDigits: 0})} PCS`;
                if (kpiUnits) kpiUnits.textContent = `Total Weight: ${Number(pipeKgs).toLocaleString('en-US', {minimumFractionDigits: 1, maximumFractionDigits: 2})} KGS`;

                if (kpiPhysTitle) kpiPhysTitle.textContent = 'Physical Count (PVC Pipes)';
                if (kpiPhys) kpiPhys.textContent = `${Number(pipePhysPcs).toLocaleString('en-US', {maximumFractionDigits: 0})} PCS`;
                if (kpiPhysUnits) {
                    kpiPhysUnits.style.display = 'block';
                    kpiPhysUnits.textContent = `Physical Weight: ${Number(pipePhysKgs).toLocaleString('en-US', {minimumFractionDigits: 1, maximumFractionDigits: 2})} KGS`;
                }

                if (kpiVar) {
                    const diffPcs = pipePhysPcs - pipePcs;
                    const diffKg = pipePhysKgs - pipeKgs;
                    const varText = (diffPcs > 0 ? '+' : '') + Number(diffPcs).toLocaleString('en-US', {maximumFractionDigits: 0}) + ` PCS (${Number(diffKg).toFixed(1)} KG)`;
                    kpiVar.textContent = varText;
                    kpiVar.style.color = Math.abs(diffPcs) < 0.01 ? '#16a34a' : (diffPcs < 0 ? '#dc2626' : '#d97706');
                }
            } else if (selectedCat === 'Raw Material') {
                if (kpiSysTitle) kpiSysTitle.textContent = 'System Stock (Raw Material)';
                const drumText = rawDrums > 0 ? ` + ${Number(rawDrums).toFixed(1)} Drm` : '';
                if (kpiSys) kpiSys.textContent = `${Number(rawBags).toLocaleString('en-US', {maximumFractionDigits: 1})} BAGS${drumText}`;
                if (kpiUnits) kpiUnits.textContent = `Total Weight: ${Number(rawKgs).toLocaleString('en-US', {minimumFractionDigits: 1, maximumFractionDigits: 2})} KGS`;

                if (kpiPhysTitle) kpiPhysTitle.textContent = 'Physical Count (Raw Material)';
                if (kpiPhys) kpiPhys.textContent = `${Number(rawPhysBags).toLocaleString('en-US', {maximumFractionDigits: 1})} BAGS`;
                if (kpiPhysUnits) {
                    kpiPhysUnits.style.display = 'block';
                    kpiPhysUnits.textContent = `Physical Weight: ${Number(rawPhysKgs).toLocaleString('en-US', {minimumFractionDigits: 1, maximumFractionDigits: 2})} KGS`;
                }

                if (kpiVar) {
                    const diffKg = rawPhysKgs - rawKgs;
                    const varText = (diffKg > 0 ? '+' : '') + Number(diffKg).toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2}) + ' KGS';
                    kpiVar.textContent = varText;
                    kpiVar.style.color = Math.abs(diffKg) < 0.01 ? '#16a34a' : (diffKg < 0 ? '#dc2626' : '#d97706');
                }
            } else if (selectedCat === 'Fittings') {
                if (kpiSysTitle) kpiSysTitle.textContent = 'System Stock (Fittings)';
                if (kpiSys) kpiSys.textContent = `${Number(fitPcs).toLocaleString('en-US', {maximumFractionDigits: 0})} PCS`;
                if (kpiUnits) kpiUnits.textContent = `CTN: ${Number(fitCtn).toLocaleString('en-US', {maximumFractionDigits: 1})} | Weight: ${Number(fitKgs).toLocaleString('en-US', {minimumFractionDigits: 1, maximumFractionDigits: 2})} KGS`;

                if (kpiPhysTitle) kpiPhysTitle.textContent = 'Physical Count (Fittings)';
                if (kpiPhys) kpiPhys.textContent = `${Number(fitPhysPcs).toLocaleString('en-US', {maximumFractionDigits: 0})} PCS`;
                if (kpiPhysUnits) {
                    kpiPhysUnits.style.display = 'block';
                    kpiPhysUnits.textContent = `CTN: ${Number(fitPhysCtn).toLocaleString('en-US', {maximumFractionDigits: 1})} | Weight: ${Number(fitPhysKgs).toLocaleString('en-US', {minimumFractionDigits: 1, maximumFractionDigits: 2})} KGS`;
                }

                if (kpiVar) {
                    const diffPcs = fitPhysPcs - fitPcs;
                    const diffKg = fitPhysKgs - fitKgs;
                    const varText = (diffPcs > 0 ? '+' : '') + Number(diffPcs).toLocaleString('en-US', {maximumFractionDigits: 0}) + ` PCS (${Number(diffKg).toFixed(1)} KG)`;
                    kpiVar.textContent = varText;
                    kpiVar.style.color = Math.abs(diffPcs) < 0.01 ? '#16a34a' : (diffPcs < 0 ? '#dc2626' : '#d97706');
                }
            } else {
                // All Categories / Combined
                if (kpiSysTitle) kpiSysTitle.textContent = 'Factory Total Weight (Calc)';
                if (kpiSys) kpiSys.textContent = `${Number(totalFactoryKgs).toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2})} KGS`;
                if (kpiUnits) {
                    kpiUnits.textContent = `Pipes: ${Number(pipePcs).toLocaleString()} Pcs | Raw: ${Number(rawBags).toFixed(0)} Bags | Fit: ${Number(fitCtn).toFixed(0)} Ctn`;
                }

                if (kpiPhysTitle) kpiPhysTitle.textContent = 'Factory Physical Weight';
                if (kpiPhys) kpiPhys.textContent = `${Number(totalPhysKgs).toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2})} KGS`;
                if (kpiPhysUnits) {
                    kpiPhysUnits.style.display = 'block';
                    kpiPhysUnits.textContent = `Pipes: ${Number(pipePhysPcs).toLocaleString()} Pcs | Raw: ${Number(rawPhysBags).toFixed(0)} Bags | Fit: ${Number(fitPhysCtn).toFixed(0)} Ctn`;
                }

                if (kpiVar) {
                    const totVar = totalPhysKgs - totalFactoryKgs;
                    const varText = (totVar > 0 ? '+' : '') + Number(totVar).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' KGS';
                    kpiVar.textContent = varText;
                    kpiVar.style.color = Math.abs(totVar) < 0.01 ? '#16a34a' : (totVar < 0 ? '#dc2626' : '#d97706');
                }
            }

            if (kpiVal) {
                const curr = window.globalCurrencySymbol || 'Rs.';
                kpiVal.textContent = `${curr} ${Number(totalVal).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
            }
        },

        computeItemClosingValue: function(it, physQty) {
            const q = Number(physQty) || 0;
            if (q <= 0) return 0;
            const sysQ = Number(it.system_stock) || 0;
            if (Math.abs(q - sysQ) < 0.0001 && it.system_value !== undefined && it.system_value !== null) {
                return Number(Number(it.system_value).toFixed(2));
            }
            const ratePerKg = Number(it.rate_per_kg) || 0;
            const physKgs = Number(it.physical_stock_kgs) || 0;
            if (ratePerKg > 0 && physKgs > 0) {
                return Number((physKgs * ratePerKg).toFixed(2));
            }
            const rate = Number(it.avg_rate) || 0;
            return rate > 0 ? Number((q * rate).toFixed(2)) : 0;
        },

        renderTable: function() {
            const tbody = document.getElementById('micItemsTbody');
            if (!tbody) return;

            const isClosed = this.data.isClosed;

            if (this.data.items.length === 0) {
                tbody.innerHTML = `<tr><td colspan="14" style="text-align: center; padding: 30px; color: #94a3b8;">No inventory items recorded in system</td></tr>`;
                return;
            }

            let rows = '';
            this.data.items.forEach((it, idx) => {
                this.ensurePhysicalUnits(it);
                const sysQty = Number(it.system_stock) || 0;
                const sysCtn = Number(it.system_stock_ctn) || 0;
                const sysPcs = Number(it.system_stock_pcs) || 0;
                const sysKgs = Number(it.system_stock_kgs) || 0;

                const physQty = Number(it.physical_stock) || 0;
                const physCtn = Number(it.physical_stock_ctn) || 0;
                const physPcs = Number(it.physical_stock_pcs) || 0;
                const physKgs = Number(it.physical_stock_kgs) || 0;
                const rate = Number(it.avg_rate) || 0;
                const diff = Number((physQty - sysQty).toFixed(2));
                const finalVal = this.computeItemClosingValue(it, physQty);

                let diffBadge = `<span style="color: #16a34a; font-weight: 700;">0.00</span>`;
                let rowBg = '';
                if (diff < 0) {
                    diffBadge = `<span style="background: #fee2e2; color: #b91c1c; padding: 2px 6px; border-radius: 4px; font-weight: 700;">${diff.toFixed(2)}</span>`;
                    rowBg = 'background: #fffafa;';
                } else if (diff > 0) {
                    diffBadge = `<span style="background: #fef3c7; color: #b45309; padding: 2px 6px; border-radius: 4px; font-weight: 700;">+${diff.toFixed(2)}</span>`;
                    rowBg = 'background: #fffdf5;';
                }

                const inputDisabled = isClosed ? 'disabled' : '';
                const inputStyle = isClosed 
                    ? 'background: #f1f5f9; border: 1px solid #cbd5e1; color: #475569;' 
                    : 'background: #fff; border: 1.5px solid #0284c7; color: #0f172a; box-shadow: 0 0 0 1px rgba(2,132,199,0.1);';

                let ctnDisplay = '<span style="color:#cbd5e1;">-</span>';
                let pcsDisplay = '<span style="color:#cbd5e1;">-</span>';
                let kgsDisplay = '<span style="color:#cbd5e1;">-</span>';

                const grp = it.group || 'Others';

                if (grp === 'PVC Pipes') {
                    // PVC Pipes: (PCS, KGS) - CTN is N/A
                    ctnDisplay = '<span style="color:#cbd5e1;" title="Pipes are not packed in cartons">-</span>';
                    pcsDisplay = (sysPcs !== 0) ? Number(sysPcs).toLocaleString('en-US', { maximumFractionDigits: 0 }) : '<span style="color:#cbd5e1;">0</span>';
                    kgsDisplay = (sysKgs !== 0) ? Number(sysKgs).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '<span style="color:#cbd5e1;">0.00</span>';
                } else if (grp === 'Raw Material') {
                    // Raw Material: (BAG/DRM, KGS) - PCS is N/A
                    const packLabel = (it.packing_type === 'Drum') ? 'Drm' : 'Bag';
                    ctnDisplay = (sysCtn !== 0) ? `${Number(sysCtn).toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 2 })} <small style="color:#64748b; font-weight: normal;">${packLabel}</small>` : '<span style="color:#cbd5e1;">-</span>';
                    pcsDisplay = '<span style="color:#cbd5e1;" title="Raw Material is not measured in Pcs">-</span>';
                    kgsDisplay = (sysKgs !== 0) ? Number(sysKgs).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '<span style="color:#cbd5e1;">0.00</span>';
                } else if (grp === 'Fittings') {
                    // Fittings: (CTN, PCS, KGS)
                    ctnDisplay = (sysCtn !== 0) ? Number(sysCtn).toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 2 }) : '<span style="color:#cbd5e1;">-</span>';
                    pcsDisplay = (sysPcs !== 0) ? Number(sysPcs).toLocaleString('en-US', { maximumFractionDigits: 0 }) : '<span style="color:#cbd5e1;">-</span>';
                    kgsDisplay = (sysKgs !== 0) ? Number(sysKgs).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '<span style="color:#cbd5e1;">-</span>';
                } else {
                    // Others (Packaging box, rolls, etc.)
                    const u = (it.unit || '').toLowerCase();
                    if (u.includes('kg')) {
                        ctnDisplay = (sysCtn > 0) ? Number(sysCtn).toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 2 }) : '<span style="color:#cbd5e1;">-</span>';
                        pcsDisplay = '<span style="color:#cbd5e1;">-</span>';
                        kgsDisplay = (sysKgs !== 0) ? Number(sysKgs).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '<span style="color:#cbd5e1;">-</span>';
                    } else {
                        ctnDisplay = (sysCtn > 0) ? Number(sysCtn).toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 2 }) : '<span style="color:#cbd5e1;">-</span>';
                        pcsDisplay = (sysPcs !== 0) ? Number(sysPcs).toLocaleString('en-US', { maximumFractionDigits: 0 }) : '<span style="color:#cbd5e1;">-</span>';
                        kgsDisplay = (sysKgs > 0) ? Number(sysKgs).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '<span style="color:#cbd5e1;">-</span>';
                    }
                }

                rows += `
                    <tr id="micRow_${idx}" class="mic-item-row" data-group="${it.group}" data-code="${(it.code || '').toLowerCase()}" data-name="${(it.name || '').toLowerCase()}" data-diff="${diff}" style="border-bottom: 1px solid #f1f5f9; ${rowBg}">
                        <td style="padding: 5px 6px; text-align: center; color: #64748b; border-right: 1px solid #f1f5f9;">${idx + 1}</td>
                        <td style="padding: 5px 8px; font-weight: 700; color: #334155; border-right: 1px solid #f1f5f9;">${it.code || '-'}</td>
                        <td style="padding: 5px 8px; font-weight: 600; color: #1e293b; border-right: 1px solid #f1f5f9;">${it.name}</td>
                        <td style="padding: 5px 8px; color: #475569; border-right: 1px solid #f1f5f9;">
                            <span style="font-size: 10.5px; background: #f1f5f9; padding: 2px 6px; border-radius: 4px;">${it.group}</span>
                        </td>
                        <td style="padding: 5px 6px; text-align: center; color: #64748b; border-right: 1px solid #f1f5f9;">${it.unit}</td>
                        <td style="padding: 4px 8px; text-align: right; color: #334155; border-right: 1px solid #f1f5f9;" title="Valuation Basis: ${it.rate_source || 'Cost'}">
                            <div style="display: flex; flex-direction: column; align-items: flex-end;">
                                <span style="font-weight: 700; color: #1e293b;">${rate.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                                ${(Number(it.rate_per_kg) > 0 && (it.unit || '').toLowerCase().includes('pc')) ? `<span style="font-size: 9px; color: #0369a1; font-weight: 600;">(${Number(it.rate_per_kg).toFixed(2)}/Kg)</span>` : ''}
                                <span style="font-size: 9px; color: #475569; background: #f1f5f9; padding: 0px 4px; border-radius: 3px; font-weight: 600; white-space: nowrap;">${it.rate_source || 'Cost'}</span>
                            </div>
                        </td>
                        
                        <!-- 3 Multi-Unit System Stock Columns -->
                        <td style="padding: 5px 6px; text-align: right; font-weight: 600; color: #0369a1; background: #f8fafc; border-right: 1px solid #f1f5f9;">
                            ${ctnDisplay}
                        </td>
                        <td style="padding: 5px 6px; text-align: right; font-weight: 600; color: #0284c7; background: #f8fafc; border-right: 1px solid #f1f5f9;">
                            ${pcsDisplay}
                        </td>
                        <td style="padding: 5px 6px; text-align: right; font-weight: 700; color: #0369a1; background: #f0f9ff; border-right: 1.5px solid #bae6fd;">
                            ${kgsDisplay}
                        </td>

                        <!-- Physical Count 3 Multi-Unit Inputs (Forward + Reverse Calculation) -->
                        ${(() => {
                            const wt = Number(it.unit_weight) || 0;
                            const ctnSize = Number(it.carton_size) || 0;
                            const u = (it.unit || '').toLowerCase();
                            const showCtn = (grp === 'Fittings') || (grp === 'Raw Material') || (grp === 'Others' && ctnSize > 1);
                            const showPcs = (grp === 'Fittings') || (grp === 'PVC Pipes') || (grp === 'Others' && !u.includes('kg'));
                            const showKgs = (grp === 'Fittings') || (grp === 'PVC Pipes') || (grp === 'Raw Material') || (grp === 'Others' && (u.includes('kg') || wt > 0));
                            const inpStyle = `width: 58px; padding: 3px 4px; text-align: right; font-size: 11px; font-weight: 700; border-radius: 3px; outline: none; ${inputStyle}`;

                            const ctnCell = showCtn
                                ? `<input type="number" step="0.01" id="micPhysCtn_${idx}" class="mic-phys-input" value="${this.roundUnitVal(physCtn, 2)}" ${inputDisabled} oninput="window.MonthlyClosingModule.onPhysicalChange(${idx}, this.value, 'ctn')" style="${inpStyle}">`
                                : `<span style="color:#cbd5e1;">-</span>`;
                            const pcsCell = showPcs
                                ? `<input type="number" step="0.01" id="micPhysPcs_${idx}" class="mic-phys-input" value="${this.roundUnitVal(physPcs, 2)}" ${inputDisabled} oninput="window.MonthlyClosingModule.onPhysicalChange(${idx}, this.value, 'pcs')" style="${inpStyle}">`
                                : `<span style="color:#cbd5e1;">-</span>`;
                            const kgsCell = showKgs
                                ? `<input type="number" step="0.01" id="micPhysKgs_${idx}" class="mic-phys-input" value="${this.roundUnitVal(physKgs, 2)}" ${inputDisabled} oninput="window.MonthlyClosingModule.onPhysicalChange(${idx}, this.value, 'kgs')" style="width: 66px; padding: 3px 4px; text-align: right; font-size: 11px; font-weight: 700; border-radius: 3px; outline: none; ${inputStyle}">`
                                : `<span style="color:#cbd5e1;">-</span>`;

                            return `
                                <td style="padding: 3px 4px; text-align: right; border-right: 1px solid #fef3c7; background: #fffdf5;">${ctnCell}</td>
                                <td style="padding: 3px 4px; text-align: right; border-right: 1px solid #fef3c7; background: #fffdf5;">${pcsCell}</td>
                                <td style="padding: 3px 4px; text-align: right; border-right: 1.5px solid #fde047; background: #fefce8;">${kgsCell}</td>
                            `;
                        })()}

                        <!-- Variance & Closing Value -->
                        <td id="micCellDiff_${idx}" style="padding: 5px 8px; text-align: right; border-right: 1px solid #f1f5f9;">
                            ${diffBadge}
                        </td>
                        <td id="micCellVal_${idx}" style="padding: 5px 8px; text-align: right; font-weight: 700; color: #15803d;">
                            ${finalVal.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </td>
                    </tr>
                `;
            });

            tbody.innerHTML = rows;

            if (!tbody.dataset.micKeyNav) {
                tbody.dataset.micKeyNav = '1';
                const selectMicRow = (tr) => {
                    if (!tr) return;
                    tbody.querySelectorAll('tr.mic-row-selected').forEach(r => r.classList.remove('mic-row-selected'));
                    tr.classList.add('mic-row-selected');
                };
                tbody.addEventListener('click', (e) => {
                    const tr = e.target && e.target.closest ? e.target.closest('tr') : null;
                    if (tr && tr.parentElement === tbody) selectMicRow(tr);
                });
                tbody.addEventListener('focusin', (e) => {
                    const tr = e.target && e.target.closest ? e.target.closest('tr') : null;
                    if (tr && tr.parentElement === tbody) selectMicRow(tr);
                });
                if (!window._micDocKeyNavBound) {
                    window._micDocKeyNavBound = true;
                    document.addEventListener('keydown', (e) => {
                        if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
                        const activeTbody = document.getElementById('micItemsTbody');
                        if (!activeTbody || activeTbody.offsetParent === null) return;

                        const inp = e.target && e.target.classList && e.target.classList.contains('mic-phys-input') ? e.target : null;
                        if (inp && inp.id) {
                            const m = inp.id.match(/^(micPhys(?:Ctn|Pcs|Kgs)_)(\d+)$/);
                            if (!m) return;
                            e.preventDefault();
                            const prefix = m[1];
                            const curIdx = parseInt(m[2], 10);
                            const step = e.key === 'ArrowDown' ? 1 : -1;
                            const maxIdx = (window.MonthlyClosingModule.data && Array.isArray(window.MonthlyClosingModule.data.items))
                                ? window.MonthlyClosingModule.data.items.length - 1
                                : 0;
                            for (let ni = curIdx + step; ni >= 0 && ni <= maxIdx; ni += step) {
                                const target = document.getElementById(prefix + ni);
                                if (target && !target.disabled && target.offsetParent !== null) {
                                    target.focus();
                                    target.select();
                                    target.scrollIntoView({ block: 'nearest' });
                                    break;
                                }
                            }
                            return;
                        }

                        const tag = (e.target && e.target.tagName) ? e.target.tagName.toUpperCase() : '';
                        if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;

                        const allRows = Array.from(activeTbody.querySelectorAll('tr'));
                        if (allRows.length === 0) return;
                        const curRow = activeTbody.querySelector('tr.mic-row-selected');
                        const curRowIdx = curRow ? allRows.indexOf(curRow) : -1;
                        if (curRowIdx === -1 && e.key === 'ArrowUp') return;

                        e.preventDefault();
                        const nextRowIdx = e.key === 'ArrowDown'
                            ? Math.min(curRowIdx + 1, allRows.length - 1)
                            : Math.max(curRowIdx - 1, 0);
                        const nextTr = allRows[nextRowIdx];
                        if (nextTr) {
                            activeTbody.querySelectorAll('tr.mic-row-selected').forEach(r => r.classList.remove('mic-row-selected'));
                            nextTr.classList.add('mic-row-selected');
                            nextTr.scrollIntoView({ block: 'nearest' });
                        }
                    });
                }
            }
        },

        onPhysicalChange: function(index, val, source = null) {
            const it = this.data.items[index];
            if (!it) return;

            this.ensurePhysicalUnits(it);
            const rawVal = parseFloat(val) || 0;
            const grp = it.group || 'Others';
            const u = (it.unit || '').toLowerCase();
            const wt = Number(it.unit_weight) || 0;
            const ctnSize = Number(it.carton_size) || 0;

            let physCtn = Number(it.physical_stock_ctn) || 0;
            let physPcs = Number(it.physical_stock_pcs) || 0;
            let physKgs = Number(it.physical_stock_kgs) || 0;
            let physQty = Number(it.physical_stock) || 0;

            if (grp === 'Fittings') {
                const effCtnSize = ctnSize > 0 ? ctnSize : 1;
                if (source === 'ctn') {
                    physCtn = rawVal;
                    physPcs = this.roundUnitVal(physCtn * effCtnSize, 2);
                    physKgs = wt > 0 ? this.roundUnitVal(physPcs * wt, 2) : 0;
                } else if (source === 'kgs') {
                    physKgs = rawVal;
                    physPcs = wt > 0 ? this.roundUnitVal(physKgs / wt, 2) : 0;
                    physCtn = effCtnSize > 0 ? this.roundUnitVal(physPcs / effCtnSize, 2) : 0;
                } else {
                    physPcs = rawVal;
                    physCtn = effCtnSize > 0 ? this.roundUnitVal(physPcs / effCtnSize, 2) : 0;
                    physKgs = wt > 0 ? this.roundUnitVal(physPcs * wt, 2) : 0;
                }
                physQty = (source === 'kgs' && wt <= 0) ? physKgs : physPcs;
            } else if (grp === 'PVC Pipes') {
                physCtn = 0;
                if (source === 'kgs') {
                    physKgs = rawVal;
                    physPcs = wt > 0 ? this.roundUnitVal(physKgs / wt, 2) : 0;
                } else {
                    physPcs = rawVal;
                    physKgs = wt > 0 ? this.roundUnitVal(physPcs * wt, 2) : 0;
                }
                physQty = u.includes('pc') ? physPcs : (wt > 0 || source === 'kgs' ? physKgs : physPcs);
            } else if (grp === 'Raw Material') {
                const packSize = wt > 0 ? wt : (it.packing_type === 'Drum' ? 200 : 25);
                physPcs = 0;
                if (source === 'ctn') {
                    physCtn = rawVal;
                    physKgs = this.roundUnitVal(physCtn * packSize, 2);
                } else {
                    physKgs = rawVal;
                    physCtn = packSize > 0 ? this.roundUnitVal(physKgs / packSize, 2) : 0;
                }
                physQty = physKgs;
            } else {
                if (u.includes('kg')) {
                    physPcs = 0;
                    if (source === 'ctn' && ctnSize > 1) {
                        physCtn = rawVal;
                        physKgs = this.roundUnitVal(physCtn * ctnSize, 2);
                    } else {
                        physKgs = rawVal;
                        physCtn = ctnSize > 1 ? this.roundUnitVal(physKgs / ctnSize, 2) : 0;
                    }
                    physQty = physKgs;
                } else {
                    if (source === 'ctn' && ctnSize > 1) {
                        physCtn = rawVal;
                        physPcs = this.roundUnitVal(physCtn * ctnSize, 2);
                        physKgs = wt > 0 ? this.roundUnitVal(physPcs * wt, 2) : 0;
                    } else if (source === 'kgs') {
                        physKgs = rawVal;
                        physPcs = wt > 0 ? this.roundUnitVal(physKgs / wt, 2) : 0;
                        physCtn = ctnSize > 1 ? this.roundUnitVal(physPcs / ctnSize, 2) : 0;
                    } else {
                        physPcs = rawVal;
                        physCtn = ctnSize > 1 ? this.roundUnitVal(physPcs / ctnSize, 2) : 0;
                        physKgs = wt > 0 ? this.roundUnitVal(physPcs * wt, 2) : 0;
                    }
                    physQty = physPcs;
                }
            }

            it.physical_stock_ctn = physCtn;
            it.physical_stock_pcs = physPcs;
            it.physical_stock_kgs = physKgs;
            it.physical_stock = physQty;

            const inpCtn = document.getElementById(`micPhysCtn_${index}`);
            const inpPcs = document.getElementById(`micPhysPcs_${index}`);
            const inpKgs = document.getElementById(`micPhysKgs_${index}`);
            if (inpCtn && source !== 'ctn') inpCtn.value = physCtn;
            if (inpPcs && source !== 'pcs') inpPcs.value = physPcs;
            if (inpKgs && source !== 'kgs') inpKgs.value = physKgs;

            const sysQty = Number(it.system_stock) || 0;
            const diff = Number((physQty - sysQty).toFixed(2));
            const finalVal = this.computeItemClosingValue(it, physQty);

            // Update row cells
            const cellDiff = document.getElementById(`micCellDiff_${index}`);
            const cellVal = document.getElementById(`micCellVal_${index}`);
            const rowEl = document.getElementById(`micRow_${index}`);

            if (cellDiff) {
                if (diff < 0) {
                    cellDiff.innerHTML = `<span style="background: #fee2e2; color: #b91c1c; padding: 2px 6px; border-radius: 4px; font-weight: 700;">${diff.toFixed(2)}</span>`;
                    if (rowEl) rowEl.style.background = '#fffafa';
                } else if (diff > 0) {
                    cellDiff.innerHTML = `<span style="background: #fef3c7; color: #b45309; padding: 2px 6px; border-radius: 4px; font-weight: 700;">+${diff.toFixed(2)}</span>`;
                    if (rowEl) rowEl.style.background = '#fffdf5';
                } else {
                    cellDiff.innerHTML = `<span style="color: #16a34a; font-weight: 700;">0.00</span>`;
                    if (rowEl) rowEl.style.background = '';
                }
            }

            if (cellVal) {
                cellVal.textContent = finalVal.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
            }

            if (rowEl) {
                rowEl.dataset.diff = diff;
            }

            this.updateKPIs();
        },

        autoMatchAll: function() {
            if (this.data.isClosed) return;
            if (!confirm("Kia aap waqai tamaam items ka Physical Count = System Stock ke barabar karna chahtay hain?")) return;

            this.data.items.forEach(it => {
                it.physical_stock = Number(it.system_stock) || 0;
                it.physical_stock_ctn = Number(it.system_stock_ctn) || 0;
                it.physical_stock_pcs = Number(it.system_stock_pcs) || 0;
                it.physical_stock_kgs = Number(it.system_stock_kgs) || 0;
            });
            this.renderTable();
            this.updateKPIs();
        },

        setupCustomDropdowns: function() {
            const configs = [
                { inputId: 'micCategoryFilter', triggerId: 'micCategoryTrigger', textId: 'micCategoryText', dropdownId: 'micCategoryDropdown', defaultText: 'All Categories' },
                { inputId: 'micVarianceFilter', triggerId: 'micVarianceTrigger', textId: 'micVarianceText', dropdownId: 'micVarianceDropdown', defaultText: 'All Items' }
            ];

            const closeAll = (exceptId) => {
                configs.forEach(c => {
                    if (c.dropdownId !== exceptId) {
                        const dd = document.getElementById(c.dropdownId);
                        if (dd) dd.style.display = 'none';
                    }
                });
            };

            configs.forEach(cfg => {
                const trigger = document.getElementById(cfg.triggerId);
                const dropdown = document.getElementById(cfg.dropdownId);
                const hiddenInput = document.getElementById(cfg.inputId);
                const textEl = document.getElementById(cfg.textId);
                if (!trigger || !dropdown || !hiddenInput || !textEl) return;

                let activeIdx = -1;
                const highlightOption = (opts) => {
                    opts.forEach((o, i) => {
                        o.classList.toggle('active', i === activeIdx);
                        if (i === activeIdx) o.scrollIntoView({ block: 'nearest' });
                    });
                };

                const chooseOption = (opt) => {
                    hiddenInput.value = opt.dataset.value || 'all';
                    textEl.textContent = opt.textContent || cfg.defaultText;
                    dropdown.querySelectorAll('.custom-select-option').forEach(o => o.classList.remove('selected', 'active'));
                    opt.classList.add('selected');
                    dropdown.style.display = 'none';
                    activeIdx = -1;
                    this.filterTable();
                };

                trigger.onclick = (e) => {
                    e.stopPropagation();
                    const isOpen = dropdown.style.display === 'block';
                    closeAll(cfg.dropdownId);
                    dropdown.style.display = isOpen ? 'none' : 'block';
                    if (!isOpen) {
                        const opts = Array.from(dropdown.querySelectorAll('.custom-select-option'));
                        activeIdx = opts.findIndex(o => o.dataset.value === hiddenInput.value);
                        highlightOption(opts);
                    }
                };

                trigger.onkeydown = (e) => {
                    const opts = Array.from(dropdown.querySelectorAll('.custom-select-option'));
                    const isOpen = dropdown.style.display === 'block';
                    if (e.key === 'ArrowDown') {
                        e.preventDefault();
                        if (!isOpen) {
                            closeAll(cfg.dropdownId);
                            dropdown.style.display = 'block';
                            activeIdx = opts.findIndex(o => o.dataset.value === hiddenInput.value);
                            if (activeIdx < 0) activeIdx = 0;
                        } else if (activeIdx < opts.length - 1) {
                            activeIdx++;
                        }
                        highlightOption(opts);
                    } else if (e.key === 'ArrowUp') {
                        e.preventDefault();
                        if (isOpen && activeIdx > 0) {
                            activeIdx--;
                            highlightOption(opts);
                        }
                    } else if (e.key === 'Enter') {
                        if (isOpen && activeIdx >= 0 && opts[activeIdx]) {
                            e.preventDefault();
                            e.stopPropagation();
                            chooseOption(opts[activeIdx]);
                        }
                    } else if (e.key === 'Escape') {
                        dropdown.style.display = 'none';
                        activeIdx = -1;
                    }
                };

                dropdown.onclick = (e) => {
                    const opt = e.target.closest('.custom-select-option');
                    if (opt) chooseOption(opt);
                };
            });

            if (!window._micCustomSelectDocClickBound) {
                window._micCustomSelectDocClickBound = true;
                document.addEventListener('click', (e) => {
                    if (!e.target.closest('.custom-select-wrapper')) {
                        document.querySelectorAll('#micCategoryDropdown, #micVarianceDropdown').forEach(dd => {
                            dd.style.display = 'none';
                        });
                    }
                });
            }
        },

        filterTable: function() {
            const sTerm = (document.getElementById('micSearchInput')?.value || '').toLowerCase().trim();
            const cat = document.getElementById('micCategoryFilter')?.value || 'all';
            const varFilter = document.getElementById('micVarianceFilter')?.value || 'all';

            // Dynamically adapt both System Stock & Physical Count table sub-headers
            ['micTh', 'micPhysTh'].forEach(prefix => {
                const th1 = document.getElementById(`${prefix}Col1`);
                const th2 = document.getElementById(`${prefix}Col2`);
                const th3 = document.getElementById(`${prefix}Col3`);
                const isPhys = (prefix === 'micPhysTh');
                const cMain = isPhys ? '#854d0e' : '#0369a1';
                const cSub  = isPhys ? '#a16207' : '#0284c7';

                if (cat === 'PVC Pipes') {
                    if (th1) { th1.textContent = '-'; th1.title = 'PVC Pipes are not packed in cartons'; th1.style.color = '#94a3b8'; }
                    if (th2) { th2.textContent = 'PCS'; th2.title = 'Total Pipe Pieces'; th2.style.color = cSub; }
                    if (th3) { th3.textContent = 'KGS'; th3.title = 'Total Pipe Weight in Kilograms'; th3.style.color = cMain; }
                } else if (cat === 'Raw Material') {
                    if (th1) { th1.textContent = 'BAG / DRM'; th1.title = 'Raw Material Packing: Bags (25kg) or Drums (200L)'; th1.style.color = cSub; }
                    if (th2) { th2.textContent = '-'; th2.title = 'Raw Material is not measured in Pieces'; th2.style.color = '#94a3b8'; }
                    if (th3) { th3.textContent = 'KGS'; th3.title = 'Total Raw Material Weight in Kilograms'; th3.style.color = cMain; }
                } else if (cat === 'Fittings') {
                    if (th1) { th1.textContent = 'CTN'; th1.title = 'Total Fitting Cartons'; th1.style.color = cMain; }
                    if (th2) { th2.textContent = 'PCS'; th2.title = 'Total Fitting Pieces'; th2.style.color = cSub; }
                    if (th3) { th3.textContent = 'KGS'; th3.title = 'Total Fitting Weight in Kilograms'; th3.style.color = cMain; }
                } else {
                    if (th1) { th1.textContent = 'CTN / BAG'; th1.title = 'Cartons (Fittings) / Bags or Drums (Raw Material)'; th1.style.color = cMain; }
                    if (th2) { th2.textContent = 'PCS'; th2.title = 'Pieces'; th2.style.color = cSub; }
                    if (th3) { th3.textContent = 'KGS'; th3.title = 'Weight in Kilograms'; th3.style.color = cMain; }
                }
            });

            const rows = document.querySelectorAll('#micItemsTbody tr.mic-item-row');
            rows.forEach(tr => {
                const code = tr.dataset.code || '';
                const name = tr.dataset.name || '';
                const grp = tr.dataset.group || '';
                const diff = parseFloat(tr.dataset.diff) || 0;

                let matchSearch = !sTerm || code.includes(sTerm) || name.includes(sTerm);
                let matchCat = (cat === 'all') || (grp === cat);
                let matchVar = true;
                if (varFilter === 'diff_only') matchVar = Math.abs(diff) > 0.001;
                else if (varFilter === 'shortage') matchVar = diff < -0.001;
                else if (varFilter === 'surplus') matchVar = diff > 0.001;

                tr.style.display = (matchSearch && matchCat && matchVar) ? '' : 'none';
            });

            // Also refresh KPIs for the selected category view
            this.updateKPIs();
        },

        openCloseModal: function() {
            if (this.data.isClosed) {
                alert("Yeh mahina pehle se close aur lock ho chuka hai!");
                return;
            }
            const policy = this.data.closingPolicy || 'continuous';
            if (policy === 'continuous') {
                alert('Inventory Closing Policy abhi "Continuous Live Stock" par set hai.\n\nMahina close aur lock karne ke liye pehle System Settings ya Inventory Movement Settings me "Monthly Closing & Rollover" muntakhib karein.');
                return;
            }
            const mNum = (this.data.periodMonth || '').split('-')[1] || '';
            if (policy === 'annual' && mNum !== '06' && mNum !== '12') {
                alert('Inventory Closing Policy abhi "Annual Closing Only" par set hai.\n\nSirf saal ke aakhir (June ya December) ki closing ho sakti hai, ya policy ko Monthly Closing par tabdeel karein.');
                return;
            }

            let surplusCount = 0;
            let shortageCount = 0;
            let matchCount = 0;

            this.data.items.forEach(it => {
                const diff = (Number(it.physical_stock) || 0) - (Number(it.system_stock) || 0);
                if (diff < -0.001) shortageCount++;
                else if (diff > 0.001) surplusCount++;
                else matchCount++;
            });

            const titleEl = document.getElementById('micModalMonthTitle');
            if (titleEl) titleEl.textContent = `Closing: ${this.data.periodLabel} (${this.data.periodMonth})`;

            const detailsEl = document.getElementById('micModalVarianceDetails');
            if (detailsEl) {
                detailsEl.innerHTML = `
                    • Bilkul Barabar (Matching): <strong>${matchCount} Items</strong><br>
                    • Kami / Wastage (Shortage): <strong style="color: #b91c1c;">${shortageCount} Items</strong><br>
                    • Zyada / Ziyadati (Surplus): <strong style="color: #b45309;">${surplusCount} Items</strong>
                `;
            }

            const pinInput = document.getElementById('micModalAdminPin');
            const wordInput = document.getElementById('micModalConfirmWord');
            const notesInput = document.getElementById('micModalNotes');
            if (pinInput) pinInput.value = '';
            if (wordInput) wordInput.value = '';
            if (notesInput) notesInput.value = '';

            const modal = document.getElementById('micCloseModal');
            if (modal) modal.style.display = 'flex';
        },

        submitClosing: async function() {
            const pin = document.getElementById('micModalAdminPin')?.value || '';
            const word = (document.getElementById('micModalConfirmWord')?.value || '').trim().toUpperCase();
            const autoAdj = document.getElementById('micModalAutoAdjust')?.checked;
            const notes = document.getElementById('micModalNotes')?.value || '';

            if (word !== 'CLOSE') {
                alert("Barah-e-karam confirmation dabbay mein lafz 'CLOSE' capital letters mein likhein!");
                return;
            }

            const payload = {
                period_month: this.data.periodMonth,
                admin_pin: pin,
                confirm_text: word,
                auto_adjust: autoAdj,
                notes: notes,
                physical_counts: this.data.items.map(it => {
                    this.ensurePhysicalUnits(it);
                    return {
                        item_id: it.item_id,
                        physical_qty: Number(it.physical_stock) || 0,
                        physical_ctn: Number(it.physical_stock_ctn) || 0,
                        physical_pcs: Number(it.physical_stock_pcs) || 0,
                        physical_kgs: Number(it.physical_stock_kgs) || 0
                    };
                })
            };

            const btnSubmit = document.getElementById('micBtnSubmitClose');
            if (btnSubmit) {
                btnSubmit.disabled = true;
                btnSubmit.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Locking Month...';
            }

            try {
                const session = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
                const companyId = session.company_id || 1;

                const res = await fetch(`api/monthly_inventory_closing.php?action=close_month&company_id=${companyId}`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(payload)
                });
                const result = await res.json();

                if (result.status === 'success') {
                    alert(result.message);
                    this.closeModals();
                    this.loadMonthPreview();
                } else {
                    alert("Error: " + result.message);
                }
            } catch(e) {
                alert("Failed to close month: " + e.message);
            } finally {
                if (btnSubmit) {
                    btnSubmit.disabled = false;
                    btnSubmit.innerHTML = '<i class="fas fa-lock"></i> Confirm & Lock Month';
                }
            }
        },

        openReopenModal: function() {
            const modal = document.getElementById('micReopenModal');
            if (modal) {
                const pin = document.getElementById('micReopenAdminPin');
                const word = document.getElementById('micReopenConfirmWord');
                if (pin) pin.value = '';
                if (word) word.value = '';
                modal.style.display = 'flex';
            }
        },

        submitReopen: async function() {
            const pin = document.getElementById('micReopenAdminPin')?.value || '';
            const word = (document.getElementById('micReopenConfirmWord')?.value || '').trim().toUpperCase();

            if (word !== 'REOPEN') {
                alert("Barah-e-karam confirmation dabbay mein lafz 'REOPEN' likhein!");
                return;
            }

            try {
                const session = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
                const companyId = session.company_id || 1;

                const res = await fetch(`api/monthly_inventory_closing.php?action=reopen_month&company_id=${companyId}`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        period_month: this.data.periodMonth,
                        admin_pin: pin,
                        confirm_text: word
                    })
                });
                const result = await res.json();
                if (result.status === 'success') {
                    alert(result.message);
                    this.closeModals();
                    this.loadMonthPreview();
                } else {
                    alert("Error: " + result.message);
                }
            } catch(e) {
                alert("Failed to reopen month: " + e.message);
            }
        },

        openHistoryModal: async function() {
            const modal = document.getElementById('micHistoryModal');
            const tbody = document.getElementById('micHistoryTbody');
            if (modal) modal.style.display = 'flex';

            if (tbody) {
                tbody.innerHTML = `<tr><td colspan="7" style="text-align: center; padding: 25px;"><i class="fas fa-spinner fa-spin"></i> Loading...</td></tr>`;
            }

            try {
                const session = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
                const companyId = session.company_id || 1;

                const res = await fetch(`api/monthly_inventory_closing.php?action=get_status&company_id=${companyId}&_cb=${Date.now()}`);
                const data = await res.json();

                if (data.status === 'success' && tbody) {
                    const closings = data.closings || [];
                    if (closings.length === 0) {
                        tbody.innerHTML = `<tr><td colspan="7" style="text-align: center; padding: 30px; color: #94a3b8;">No historical closed months recorded yet</td></tr>`;
                        return;
                    }

                    let rows = '';
                    closings.forEach(c => {
                        const curr = window.globalCurrencySymbol || 'Rs.';
                        const val = Number(c.total_stock_value || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
                        const qty = Number(c.total_physical_qty || 0).toLocaleString('en-US', { minimumFractionDigits: 2 });

                        rows += `
                            <tr style="border-bottom: 1px solid #f1f5f9;">
                                <td style="padding: 6px 8px; font-weight: 700; color: var(--theme-primary, #1F4E79);">${c.period_label} (${c.period_month})</td>
                                <td style="padding: 6px 8px; color: #475569;">${c.closed_at} by <strong>${c.closed_by}</strong></td>
                                <td style="padding: 6px 8px; text-align: right;">${c.total_items} Items</td>
                                <td style="padding: 6px 8px; text-align: right; font-weight: 600;">${qty}</td>
                                <td style="padding: 6px 8px; text-align: right; font-weight: 700; color: #15803d;">${curr} ${val}</td>
                                <td style="padding: 6px 8px; text-align: center;">
                                    <span style="background: #e0f2fe; color: #0369a1; padding: 2px 7px; border-radius: 10px; font-weight: 700; font-size: 10.5px;">Locked</span>
                                </td>
                                <td style="padding: 6px 8px; text-align: center;">
                                    <button type="button" onclick="window.MonthlyClosingModule.viewClosedMonth('${c.period_month}')" style="background: #0284c7; color: white; border: none; padding: 2px 8px; border-radius: 3px; font-weight: 700; font-size: 10.5px; cursor: pointer;">
                                        View Sheet
                                    </button>
                                </td>
                            </tr>
                        `;
                    });
                    tbody.innerHTML = rows;
                }
            } catch(e) {
                if (tbody) tbody.innerHTML = `<tr><td colspan="7" style="color: #dc2626; text-align: center; padding: 20px;">Failed to load history</td></tr>`;
            }
        },

        viewClosedMonth: function(periodMonth) {
            this.closeModals();
            const mInput = document.getElementById('micSelectMonth');
            if (mInput) {
                mInput.value = periodMonth;
                this.loadMonthPreview();
            }
        },

        closeModals: function() {
            const m1 = document.getElementById('micCloseModal');
            const m2 = document.getElementById('micReopenModal');
            const m3 = document.getElementById('micHistoryModal');
            if (m1) m1.style.display = 'none';
            if (m2) m2.style.display = 'none';
            if (m3) m3.style.display = 'none';
        },

        printStockSheet: function() {
            const pMonth = this.data.periodLabel || this.data.periodMonth;
            const items = this.data.items || [];

            let printRows = '';
            items.forEach((it, idx) => {
                const sysCtn = Number(it.system_stock_ctn) || 0;
                const sysPcs = Number(it.system_stock_pcs) || 0;
                const sysKgs = Number(it.system_stock_kgs) || 0;
                const grp = it.group || 'Others';

                let ctnStr = '-';
                let pcsStr = '-';
                let kgsStr = '-';

                let box1 = '<div style="border: 1px dashed #64748b; height: 18px; width: 50px; margin: 0 auto;"></div>';
                let box2 = '<div style="border: 1px dashed #64748b; height: 18px; width: 50px; margin: 0 auto;"></div>';
                let box3 = '<div style="border: 1px dashed #64748b; height: 18px; width: 60px; margin: 0 auto;"></div>';

                if (grp === 'PVC Pipes') {
                    // PVC Pipes: (PCS, KGS) - CTN is N/A
                    ctnStr = '-';
                    pcsStr = (sysPcs !== 0) ? sysPcs.toLocaleString('en-US', { maximumFractionDigits: 0 }) : '0';
                    kgsStr = (sysKgs !== 0) ? sysKgs.toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) : '0.0';
                    box1 = '<span style="color:#cbd5e1; font-size: 11px;">-</span>';
                } else if (grp === 'Raw Material') {
                    // Raw Material: (BAG/DRM, KGS) - PCS is N/A
                    const packLabel = (it.packing_type === 'Drum') ? 'Drm' : 'Bag';
                    ctnStr = (sysCtn !== 0) ? `${sysCtn.toLocaleString('en-US', { maximumFractionDigits: 1 })} ${packLabel}` : '-';
                    pcsStr = '-';
                    kgsStr = (sysKgs !== 0) ? sysKgs.toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) : '0.0';
                    box2 = '<span style="color:#cbd5e1; font-size: 11px;">-</span>';
                } else if (grp === 'Fittings') {
                    // Fittings: (CTN, PCS, KGS)
                    ctnStr = (sysCtn !== 0) ? sysCtn.toLocaleString('en-US', { maximumFractionDigits: 1 }) : '-';
                    pcsStr = (sysPcs !== 0) ? sysPcs.toLocaleString('en-US', { maximumFractionDigits: 0 }) : '-';
                    kgsStr = (sysKgs !== 0) ? sysKgs.toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) : '-';
                } else {
                    const u = (it.unit || '').toLowerCase();
                    if (u.includes('kg')) {
                        ctnStr = (sysCtn > 0) ? sysCtn.toLocaleString('en-US', { maximumFractionDigits: 1 }) : '-';
                        pcsStr = '-';
                        kgsStr = (sysKgs !== 0) ? sysKgs.toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) : '-';
                        box2 = '<span style="color:#cbd5e1; font-size: 11px;">-</span>';
                        if (sysCtn <= 0) box1 = '<span style="color:#cbd5e1; font-size: 11px;">-</span>';
                    } else {
                        ctnStr = (sysCtn > 0) ? sysCtn.toLocaleString('en-US', { maximumFractionDigits: 1 }) : '-';
                        pcsStr = (sysPcs !== 0) ? sysPcs.toLocaleString('en-US', { maximumFractionDigits: 0 }) : '-';
                        kgsStr = (sysKgs > 0) ? sysKgs.toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) : '-';
                        if (sysCtn <= 0) box1 = '<span style="color:#cbd5e1; font-size: 11px;">-</span>';
                        if (sysKgs <= 0) box3 = '<span style="color:#cbd5e1; font-size: 11px;">-</span>';
                    }
                }

                printRows += `
                    <tr>
                        <td style="padding: 4px; text-align: center; border: 1px solid #cbd5e1;">${idx + 1}</td>
                        <td style="padding: 4px 6px; font-weight: 700; border: 1px solid #cbd5e1;">${it.code || '-'}</td>
                        <td style="padding: 4px 6px; border: 1px solid #cbd5e1;">${it.name}</td>
                        <td style="padding: 4px 6px; border: 1px solid #cbd5e1;">${it.group}</td>
                        <td style="padding: 4px; text-align: center; border: 1px solid #cbd5e1;">${it.unit}</td>
                        
                        <!-- Computer System Stock 3 Columns -->
                        <td style="padding: 4px; text-align: right; border: 1px solid #cbd5e1; background: #f8fafc; font-weight: 600;">${ctnStr}</td>
                        <td style="padding: 4px; text-align: right; border: 1px solid #cbd5e1; background: #f8fafc; font-weight: 600;">${pcsStr}</td>
                        <td style="padding: 4px; text-align: right; border: 1px solid #cbd5e1; background: #f0f9ff; font-weight: 700;">${kgsStr}</td>
                        
                        <!-- Godown Count 3 Boxes -->
                        <td style="padding: 3px; text-align: center; border: 1px solid #cbd5e1; width: 60px;">
                            ${box1}
                        </td>
                        <td style="padding: 3px; text-align: center; border: 1px solid #cbd5e1; width: 60px;">
                            ${box2}
                        </td>
                        <td style="padding: 3px; text-align: center; border: 1px solid #cbd5e1; width: 70px;">
                            ${box3}
                        </td>
                        
                        <td style="padding: 4px; border: 1px solid #cbd5e1; width: 80px;"></td>
                    </tr>
                `;
            });

            const html = `
                <!DOCTYPE html>
                <html>
                <head>
                    <title>Physical Stock-Taking Count Sheet - ${pMonth}</title>
                    <style>
                        body { font-family: Arial, sans-serif; font-size: 10.5px; margin: 15px; }
                        table { width: 100%; border-collapse: collapse; margin-top: 12px; }
                        th { background: #f1f5f9; padding: 5px; border: 1px solid #94a3b8; font-size: 10px; }
                        @media print {
                            body { margin: 8mm; }
                            button { display: none; }
                        }
                    </style>
                </head>
                <body>
                    <div style="display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #0284c7; padding-bottom: 8px;">
                        <div>
                            <h2 style="margin: 0; color: #1e3a8a; font-size: 16px;">FACTORY PHYSICAL STOCK-TAKING COUNT SHEET (CTN / PCS / KGS)</h2>
                            <div style="font-size: 12px; font-weight: 700; color: #475569; margin-top: 3px;">Audit Period: ${pMonth}</div>
                        </div>
                        <div style="text-align: right; font-size: 10.5px; color: #64748b;">
                            <div>Print Date: ${new Date().toLocaleDateString('en-GB')}</div>
                            <div>Factory Location: Main Godown & Factory Floor</div>
                        </div>
                    </div>
                    <table>
                        <thead>
                            <tr>
                                <th rowspan="2" style="width: 25px;">#</th>
                                <th rowspan="2" style="width: 75px;">Item Code</th>
                                <th rowspan="2">Item Description</th>
                                <th rowspan="2" style="width: 80px;">Category</th>
                                <th rowspan="2" style="width: 40px;">Unit</th>
                                <th colspan="3" style="text-align: center; background: #e0f2fe; color: #0369a1;">Computer System Stock</th>
                                <th colspan="3" style="text-align: center; background: #fefce8; color: #854d0e;">Godown Physical Count</th>
                                <th rowspan="2" style="width: 80px;">Remarks</th>
                            </tr>
                            <tr style="font-size: 9.5px;">
                                <th style="width: 55px; background: #f0f9ff;">CTN / BAG</th>
                                <th style="width: 50px; background: #f0f9ff;">PCS</th>
                                <th style="width: 65px; background: #e0f2fe;">KGS</th>
                                <th style="width: 60px; background: #fef9c3;">CTN / BAG</th>
                                <th style="width: 60px; background: #fef9c3;">PCS</th>
                                <th style="width: 70px; background: #fef08a;">KGS</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${printRows}
                        </tbody>
                    </table>
                    <div style="margin-top: 30px; display: flex; justify-content: space-between; font-weight: 700; font-size: 11px;">
                        <div>Counted By (Storekeeper): ____________________</div>
                        <div>Verified By (Factory Manager): ____________________</div>
                        <div>Approved By (Administrator): ____________________</div>
                    </div>
                    <script>
                        window.onload = function() { window.print(); };
                    </script>
                </body>
                </html>
            `;

            const w = window.open('', '_blank');
            if (w) {
                w.document.open();
                w.document.write(html);
                w.document.close();
            } else {
                alert("Pop-up blocked! Barah-e-karam browser mein pop-ups allow karein.");
            }
        }
    };

    window.MonthlyClosingModule = MonthlyClosingModule;

})(window);


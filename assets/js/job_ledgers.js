window.JobLedgersModule = {
    _v2: true,
    jobs: [],
    currentData: [],
    currentTotals: { debit: 0, credit: 0, pl: 0 },

    getEl: function(id) {
        return document.getElementById(id);
    },

    getCompanyId: function() {
        const session = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
        return window.selectedCompanyId || window.currentCompanyId || session.company_id || 1;
    },

    getLocalDateStr: function(d) {
        const dt = d || new Date();
        const y = dt.getFullYear();
        const m = String(dt.getMonth() + 1).padStart(2, '0');
        const day = String(dt.getDate()).padStart(2, '0');
        return `${y}-${m}-${day}`;
    },

    formatDisplayDate: function(dateStr) {
        if (!dateStr) return '';
        const parts = String(dateStr).split(' ')[0].split('-');
        if (parts.length !== 3) return dateStr;
        const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
        const mIdx = parseInt(parts[1], 10) - 1;
        return `${parts[2]}-${months[mIdx] || parts[1]}-${parts[0]}`;
    },

    formatAmt: function(amt, showZero) {
        const val = parseFloat(amt || 0);
        if (!showZero && val === 0) return '';
        return val.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    },

    formatPL: function(amt) {
        const val = parseFloat(amt || 0);
        if (val < 0) {
            return '(' + Math.abs(val).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ')';
        }
        return val.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    },

    escapeHtml: function(str) {
        return String(str == null ? '' : str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;');
    },

    init: function() {
        this.currentData = [];
        this.currentTotals = { debit: 0, credit: 0, pl: 0 };
        this.setDefaultDates();
        this.initCustomDropdowns();
        this.bindEvents();
        this.fetchJobs();
    },

    setDefaultDates: function() {
        const now = new Date();
        const firstDay = new Date(now.getFullYear(), now.getMonth(), 1);
        const fEl = this.getEl('jl_from_date');
        const tEl = this.getEl('jl_to_date');
        if (fEl) fEl.value = this.getLocalDateStr(firstDay);
        if (tEl) tEl.value = this.getLocalDateStr(now);
    },

    fetchJobs: function() {
        const self = this;
        fetch(`api/job_ledgers.php?action=get_jobs&company_id=${self.getCompanyId()}`)
            .then(r => r.json())
            .then(data => {
                self.jobs = Array.isArray(data) ? data : [];
                self.setupSuggest();
            })
            .catch(e => console.error('Error fetching jobs:', e));
    },

    setupSuggest: function() {
        const self = this;
        const select = self.getEl('jl_job');
        if (!select) return;

        select.innerHTML = '<option value="">Select Job...</option>';
        self.jobs.forEach(j => {
            const opt = document.createElement('option');
            opt.value = j.id;
            opt.textContent = j.job_no + ' - ' + (j.description || '');
            select.appendChild(opt);
        });

        self.syncCustomDropdown('jl_job');

        select.onchange = function() {
            const jobId = this.value;
            if (!jobId) {
                self.getEl('jl_customer').value = '';
                self.getEl('jl_incharge').value = '';
                self.getEl('jl_est_cost').value = '0.00';
                self.getEl('jl_val_job').value = '0.00';
                self.currentData = [];
                self.currentTotals = { debit: 0, credit: 0, pl: 0 };
                self.getEl('jl_tbody').innerHTML = '<tr><td colspan="8" style="text-align: center; padding: 24px; color: #64748b; font-style: italic;">Select a job to view ledger transactions.</td></tr>';
                self.getEl('jl_tot_debit').textContent = '0.00';
                self.getEl('jl_tot_credit').textContent = '0.00';
                const plEl = self.getEl('jl_tot_pl');
                plEl.textContent = '0.00';
                plEl.style.color = '#0f172a';
                return;
            }
            const j = self.jobs.find(x => x.id == jobId);
            if (j) {
                self.onJobSelected(j);
            }
        };
    },

    onJobSelected: function(j) {
        this.getEl('jl_customer').value = j.customer_name || '-';
        this.getEl('jl_incharge').value = j.job_incharge_name || '-';
        this.getEl('jl_est_cost').value = this.formatAmt(j.estimated_cost, true);
        this.getEl('jl_val_job').value = this.formatAmt(j.value_of_job, true);
        this.displayReport();
    },

    bindEvents: function() {
        const self = this;

        const chkPeriod = self.getEl('jl_chk_period');
        const fromDate = self.getEl('jl_from_date');
        const toDate = self.getEl('jl_to_date');
        if (chkPeriod && fromDate && toDate) {
            chkPeriod.onchange = () => {
                const enabled = chkPeriod.checked;
                fromDate.disabled = !enabled;
                toDate.disabled = !enabled;
                if (self.getEl('jl_job')?.value) {
                    self.displayReport();
                }
            };
        }

        const btnDisplay = self.getEl('jl_btn_display');
        if (btnDisplay) {
            btnDisplay.onclick = () => self.displayReport();
        }

        const btnExcel = self.getEl('jl_btn_excel');
        if (btnExcel) {
            btnExcel.onclick = () => self.exportExcel();
        }

        const btnPrint = self.getEl('jl_btn_print');
        if (btnPrint) {
            btnPrint.onclick = () => {
                const jobVal = self.getEl('jl_job')?.value;
                if (!jobVal) {
                    alert('Please select a Job first.');
                    return;
                }
                self.printReport();
            };
        }

        // Row click selection (no auto-select on load)
        const tbody = self.getEl('jl_tbody');
        if (tbody && !tbody._clickBound) {
            tbody._clickBound = true;
            tbody.addEventListener('click', (e) => {
                const tr = e.target.closest('tr');
                if (!tr || tr.querySelector('td[colspan]')) return;
                const wasSelected = tr.classList.contains('selected-row');
                tbody.querySelectorAll('tr.selected-row').forEach(r => r.classList.remove('selected-row'));
                if (!wasSelected) {
                    tr.classList.add('selected-row');
                }
            });
        }

        // Keyboard ArrowUp / ArrowDown row navigation inside #jl_root
        if (!self._keyNavBound) {
            self._keyNavBound = true;
            document.addEventListener('keydown', (e) => {
                const root = document.getElementById('jl_root');
                if (!root || !root.offsetParent) return;
                if (root.querySelector('.jl-dd.open')) return;

                const activeTag = document.activeElement ? document.activeElement.tagName.toUpperCase() : '';
                if (activeTag === 'INPUT' || activeTag === 'TEXTAREA' || activeTag === 'SELECT') return;

                if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
                    const tb = document.getElementById('jl_tbody');
                    if (!tb) return;
                    const rows = Array.from(tb.querySelectorAll('tr')).filter(r => !r.querySelector('td[colspan]'));
                    if (!rows.length) return;

                    e.preventDefault();
                    e.stopPropagation();

                    const curIdx = rows.findIndex(r => r.classList.contains('selected-row'));
                    let nextIdx = 0;
                    if (e.key === 'ArrowDown') {
                        nextIdx = curIdx === -1 ? 0 : Math.min(curIdx + 1, rows.length - 1);
                    } else {
                        nextIdx = curIdx === -1 ? rows.length - 1 : Math.max(curIdx - 1, 0);
                    }

                    rows.forEach(r => r.classList.remove('selected-row'));
                    rows[nextIdx].classList.add('selected-row');
                    rows[nextIdx].scrollIntoView({ block: 'nearest', behavior: 'auto' });
                }
            });
        }
    },

    initCustomDropdowns: function() {
        const self = this;
        const root = document.getElementById('jl_root');
        if (!root) return;

        root.querySelectorAll('.jl-dd').forEach(dd => {
            if (dd.dataset.bound) return;
            dd.dataset.bound = '1';
            const trigger = dd.querySelector('.jl-dd-trigger');
            const search = dd.querySelector('.jl-dd-search');
            const list = dd.querySelector('.jl-dd-list');
            const selectId = dd.dataset.for;

            const getVisibleOpts = () => Array.from(list.querySelectorAll('.jl-dd-opt')).filter(o => o.style.display !== 'none');
            const moveHighlight = (dir) => {
                const opts = getVisibleOpts();
                if (!opts.length) return;
                let idx = opts.findIndex(o => o.classList.contains('active'));
                if (idx === -1) idx = dir > 0 ? 0 : opts.length - 1;
                else idx = Math.max(0, Math.min(opts.length - 1, idx + dir));
                list.querySelectorAll('.jl-dd-opt').forEach(o => o.classList.remove('active'));
                opts[idx].classList.add('active');
                opts[idx].scrollIntoView({ block: 'nearest' });
            };

            trigger.addEventListener('click', (e) => {
                e.stopPropagation();
                const wasOpen = dd.classList.contains('open');
                root.querySelectorAll('.jl-dd.open').forEach(o => o.classList.remove('open'));
                if (!wasOpen) {
                    dd.classList.add('open');
                    if (search) {
                        search.value = '';
                        list.querySelectorAll('.jl-dd-opt').forEach(opt => opt.style.display = '');
                        setTimeout(() => search.focus(), 10);
                    }
                }
            });

            trigger.addEventListener('keydown', (e) => {
                if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
                    e.preventDefault(); e.stopPropagation();
                    if (!dd.classList.contains('open')) {
                        root.querySelectorAll('.jl-dd.open').forEach(o => o.classList.remove('open'));
                        dd.classList.add('open');
                        if (search) {
                            search.value = '';
                            list.querySelectorAll('.jl-dd-opt').forEach(opt => opt.style.display = '');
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
                    list.querySelectorAll('.jl-dd-opt').forEach(opt => {
                        opt.style.display = opt.textContent.toLowerCase().includes(q) ? '' : 'none';
                    });
                    const vis = getVisibleOpts();
                    if (vis.length && !vis.some(o => o.classList.contains('active'))) {
                        list.querySelectorAll('.jl-dd-opt').forEach(o => o.classList.remove('active'));
                        vis[0].classList.add('active');
                    }
                });
                search.addEventListener('keydown', (e) => {
                    if (e.key === 'ArrowDown') {
                        e.preventDefault(); e.stopPropagation(); moveHighlight(1);
                    } else if (e.key === 'ArrowUp') {
                        e.preventDefault(); e.stopPropagation(); moveHighlight(-1);
                    } else if (e.key === 'Enter') {
                        e.preventDefault(); e.stopPropagation();
                        const vis = getVisibleOpts();
                        const act = vis.find(o => o.classList.contains('active')) || vis[0];
                        if (act) act.click();
                        trigger.focus();
                    } else if (e.key === 'Escape') {
                        e.preventDefault(); dd.classList.remove('open'); trigger.focus();
                    }
                });
                search.addEventListener('click', (e) => e.stopPropagation());
            }

            list.addEventListener('click', (e) => {
                const opt = e.target.closest('.jl-dd-opt');
                if (!opt) return;
                const sel = document.getElementById(selectId);
                if (sel) {
                    sel.value = opt.dataset.value || '';
                    sel.dispatchEvent(new Event('change'));
                }
                trigger.textContent = opt.textContent;
                list.querySelectorAll('.jl-dd-opt').forEach(o => o.classList.remove('active'));
                opt.classList.add('active');
                dd.classList.remove('open');
            });

            self.syncCustomDropdown(selectId);
        });

        if (!self._outsideBound) {
            self._outsideBound = true;
            document.addEventListener('click', (e) => {
                if (!e.target.closest('#jl_root .jl-dd')) {
                    document.querySelectorAll('#jl_root .jl-dd.open').forEach(o => o.classList.remove('open'));
                }
            });
        }
    },

    syncCustomDropdown: function(selectId) {
        const sel = document.getElementById(selectId);
        const dd = document.querySelector(`#jl_root .jl-dd[data-for="${selectId}"]`);
        if (!sel || !dd) return;
        const list = dd.querySelector('.jl-dd-list');
        const trigger = dd.querySelector('.jl-dd-trigger');
        const curVal = sel.value;

        list.innerHTML = Array.from(sel.options).map(opt => {
            const isAct = opt.value === curVal;
            return `<div class="jl-dd-opt${isAct ? ' active' : ''}" data-value="${this.escapeHtml(opt.value)}">${this.escapeHtml(opt.text)}</div>`;
        }).join('');

        const activeOpt = sel.options[sel.selectedIndex] || sel.options[0];
        if (activeOpt) trigger.textContent = activeOpt.text;
    },

    displayReport: async function() {
        const self = this;
        const jobVal = self.getEl('jl_job')?.value;
        if (!jobVal) {
            alert('Please select a Job to display the ledger.');
            return;
        }

        const tbody = self.getEl('jl_tbody');
        tbody.innerHTML = '<tr><td colspan="8" style="text-align:center; padding:24px; color:#64748b;"><i class="fas fa-spinner fa-spin"></i> Loading job ledger...</td></tr>';

        try {
            let url = `api/job_ledgers.php?action=get_job_ledger&job_id=${encodeURIComponent(jobVal)}&company_id=${self.getCompanyId()}`;
            const chkPeriod = self.getEl('jl_chk_period');
            if (chkPeriod && chkPeriod.checked) {
                const fDate = self.getEl('jl_from_date')?.value;
                const tDate = self.getEl('jl_to_date')?.value;
                if (fDate && tDate) {
                    url += `&from_date=${encodeURIComponent(fDate)}&to_date=${encodeURIComponent(tDate)}`;
                }
            }

            const res = await fetch(url);
            const data = await res.json();

            if (data.error) {
                alert('Error: ' + data.error);
                tbody.innerHTML = '';
                return;
            }

            tbody.innerHTML = '';
            let totDebit = 0;
            let totCredit = 0;

            const txs = data.data || [];
            if (txs.length === 0) {
                tbody.innerHTML = '<tr><td colspan="8" style="text-align:center; padding:24px; color:#64748b; font-style:italic;">No transactions found for this job.</td></tr>';
            } else {
                txs.forEach(tx => {
                    const d = parseFloat(tx.debit || 0);
                    const c = parseFloat(tx.credit || 0);
                    const pl = parseFloat(tx.profit_loss || 0);
                    totDebit += d;
                    totCredit += c;

                    const plColor = pl < 0 ? '#dc2626' : '#0f172a';
                    const tr = document.createElement('tr');
                    tr.innerHTML = `
                        <td style="white-space:nowrap;">${self.escapeHtml(self.formatDisplayDate(tx.date))}</td>
                        <td style="font-family:monospace; font-weight:600; color:#0284c7; white-space:nowrap;">${self.escapeHtml(tx.tran_no || '')}</td>
                        <td style="font-family:monospace; white-space:nowrap;">${self.escapeHtml(tx.account_code || '')}</td>
                        <td>${self.escapeHtml(tx.account_name || '')}</td>
                        <td>${self.escapeHtml(tx.description || '')}</td>
                        <td style="text-align:right;">${self.formatAmt(d, false)}</td>
                        <td style="text-align:right;">${self.formatAmt(c, false)}</td>
                        <td style="text-align:right; font-weight:700; color:${plColor};">${self.formatPL(pl)}</td>
                    `;
                    tbody.appendChild(tr);
                });
            }

            self.getEl('jl_tot_debit').textContent = self.formatAmt(totDebit, true);
            self.getEl('jl_tot_credit').textContent = self.formatAmt(totCredit, true);

            const finalPL = totCredit - totDebit;
            const plEl = self.getEl('jl_tot_pl');
            plEl.textContent = self.formatPL(finalPL);
            plEl.style.color = finalPL < 0 ? '#dc2626' : '#15803d';

            self.currentData = txs;
            self.currentTotals = { debit: totDebit, credit: totCredit, pl: finalPL };
        } catch (e) {
            console.error(e);
            alert('Error fetching ledger: ' + e.message);
            tbody.innerHTML = '';
        }
    },

    exportExcel: function() {
        const self = this;
        const jobSel = self.getEl('jl_job');
        if (!jobSel || !jobSel.value) {
            alert('Please select a Job first.');
            return;
        }
        if (!self.currentData || self.currentData.length === 0) {
            alert('No transactions to export.');
            return;
        }

        const jobText = jobSel.options[jobSel.selectedIndex]?.text || '';
        const customer = self.getEl('jl_customer')?.value || '';
        const incharge = self.getEl('jl_incharge')?.value || '';
        const estCost = self.getEl('jl_est_cost')?.value || '0.00';
        const valJob = self.getEl('jl_val_job')?.value || '0.00';
        const session = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
        const companyName = session.company_name || 'Company';

        let rowsHtml = self.currentData.map(tx => {
            const d = parseFloat(tx.debit || 0);
            const c = parseFloat(tx.credit || 0);
            const pl = parseFloat(tx.profit_loss || 0);
            return `<tr>
                <td>${self.escapeHtml(self.formatDisplayDate(tx.date))}</td>
                <td>${self.escapeHtml(tx.tran_no || '')}</td>
                <td>${self.escapeHtml(tx.account_code || '')}</td>
                <td>${self.escapeHtml(tx.account_name || '')}</td>
                <td>${self.escapeHtml(tx.description || '')}</td>
                <td style="text-align:right;">${d === 0 ? '' : self.formatAmt(d, true)}</td>
                <td style="text-align:right;">${c === 0 ? '' : self.formatAmt(c, true)}</td>
                <td style="text-align:right; font-weight:bold;">${self.formatPL(pl)}</td>
            </tr>`;
        }).join('');

        const tot = self.currentTotals;
        const html = `
            <html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40">
            <head><meta charset="utf-8"><style>
                table { border-collapse: collapse; font-family: Arial, sans-serif; font-size: 11px; }
                th, td { border: 1px solid #cbd5e1; padding: 4px 6px; }
                th { background: #1F4E79; color: #ffffff; font-weight: bold; }
            </style></head>
            <body>
                <table>
                    <tr><th colspan="8" style="font-size:14px; text-align:left;">${self.escapeHtml(companyName)} - Job Ledger</th></tr>
                    <tr><td><b>Job:</b></td><td colspan="3">${self.escapeHtml(jobText)}</td><td><b>Customer:</b></td><td colspan="3">${self.escapeHtml(customer)}</td></tr>
                    <tr><td><b>Incharge:</b></td><td colspan="3">${self.escapeHtml(incharge)}</td><td><b>Est. Cost / Value:</b></td><td colspan="3">${self.escapeHtml(estCost)} / ${self.escapeHtml(valJob)}</td></tr>
                    <tr><th>Date</th><th>Tran. No.</th><th>Account Code</th><th>Account Name</th><th>Description</th><th>Debit</th><th>Credit</th><th>Profit / (Loss)</th></tr>
                    ${rowsHtml}
                    <tr style="background:#f1f5f9; font-weight:bold;">
                        <td colspan="5" style="text-align:right;">Totals</td>
                        <td style="text-align:right;">${self.formatAmt(tot.debit, true)}</td>
                        <td style="text-align:right;">${self.formatAmt(tot.credit, true)}</td>
                        <td style="text-align:right;">${self.formatPL(tot.pl)}</td>
                    </tr>
                </table>
            </body></html>`;

        const blob = new Blob([html], { type: 'application/vnd.ms-excel' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = `Job_Ledger_${jobText.replace(/[^a-zA-Z0-9_-]/g, '_')}.xls`;
        a.click();
    },

    printReport: function() {
        const self = this;
        const jobSel = self.getEl('jl_job');
        const jobVal = jobSel?.value;
        if (!jobVal) {
            alert('No data to print. Please display a report first.');
            return;
        }

        const jobNo = jobSel.options[jobSel.selectedIndex]?.text || '';
        const customer = self.getEl('jl_customer')?.value || '-';
        const incharge = self.getEl('jl_incharge')?.value || '-';
        const estCost = self.getEl('jl_est_cost')?.value || '0.00';
        const valJob = self.getEl('jl_val_job')?.value || '0.00';

        const chkPeriod = self.getEl('jl_chk_period');
        const periodText = (chkPeriod && chkPeriod.checked)
            ? `${self.formatDisplayDate(self.getEl('jl_from_date')?.value)} to ${self.formatDisplayDate(self.getEl('jl_to_date')?.value)}`
            : 'All Dates';

        const session = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
        const companyName = session.company_name || 'SoftifyX Financials';
        const themePrimary = getComputedStyle(document.documentElement).getPropertyValue('--theme-primary').trim() || '#1F4E79';
        const baseUrl = window.location.origin + window.location.pathname.replace(/[^/]*$/, '');
        const actualLogo = (typeof window.getCompanyLogo === 'function')
            ? window.getCompanyLogo()
            : ((typeof logoData !== 'undefined' && logoData) ? logoData : 'assets/logos/logo.png');

        let rowsHtml = '';
        if (!self.currentData || self.currentData.length === 0) {
            rowsHtml = '<tr><td colspan="8" style="text-align:center; padding:12px; color:#64748b; font-style:italic;">No transactions found for this job.</td></tr>';
        } else {
            rowsHtml = self.currentData.map(tx => {
                const d = parseFloat(tx.debit || 0);
                const c = parseFloat(tx.credit || 0);
                const pl = parseFloat(tx.profit_loss || 0);
                const plColor = pl < 0 ? '#dc2626' : '#0f172a';
                return `<tr>
                    <td style="white-space:nowrap;">${self.escapeHtml(self.formatDisplayDate(tx.date))}</td>
                    <td style="white-space:nowrap;">${self.escapeHtml(tx.tran_no || '')}</td>
                    <td style="white-space:nowrap;">${self.escapeHtml(tx.account_code || '')}</td>
                    <td>${self.escapeHtml(tx.account_name || '')}</td>
                    <td>${self.escapeHtml(tx.description || '')}</td>
                    <td style="text-align:right;">${self.formatAmt(d, false)}</td>
                    <td style="text-align:right;">${self.formatAmt(c, false)}</td>
                    <td style="text-align:right; font-weight:bold; color:${plColor};">${self.formatPL(pl)}</td>
                </tr>`;
            }).join('');
        }

        const tot = self.currentTotals || { debit: 0, credit: 0, pl: 0 };
        const totPlColor = tot.pl < 0 ? '#dc2626' : '#15803d';

        const printContent = `<!DOCTYPE html><html><head><title>Job Ledgers</title><base href="${baseUrl}">
        <style>
            @page { size: A4 landscape; margin: 10mm; }
            body { font-family: 'Segoe UI', Arial, sans-serif; font-size: 11px; color: #1e293b; margin: 0; padding: 10px; }
            .hdr { display: flex; align-items: center; justify-content: space-between; margin-bottom: 12px; padding-bottom: 8px; border-bottom: 2px solid ${themePrimary}; }
            .hdr-left { width: 120px; }
            .hdr-center { flex: 1; text-align: center; }
            .hdr-right { width: 120px; text-align: right; font-size: 10px; color: #64748b; }
            .hdr h1 { margin: 0; font-size: 18px; color: ${themePrimary}; }
            .hdr h2 { margin: 3px 0 0; font-size: 13px; color: #475569; font-weight: 600; }
            .job-info { margin-bottom: 12px; width: 100%; border-collapse: collapse; background: #f8fafc; border: 1px solid #cbd5e1; }
            .job-info td { padding: 5px 8px; font-size: 11px; border: 1px solid #e2e8f0; }
            table.data-table { width: 100%; border-collapse: collapse; }
            table.data-table th, table.data-table td { border: 1px solid #cbd5e1; padding: 5px 6px; }
            table.data-table th { background: ${themePrimary}; color: #ffffff; font-weight: 700; text-align: left; font-size: 10px; text-transform: uppercase; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
        </style></head><body>
            <div class="hdr">
                <div class="hdr-left"><img src="${actualLogo}" style="max-height:52px;" onerror="this.style.display='none'"></div>
                <div class="hdr-center"><h1>${self.escapeHtml(companyName)}</h1><h2>Job Ledgers Report</h2></div>
                <div class="hdr-right">Period:<br><b>${self.escapeHtml(periodText)}</b></div>
            </div>

            <table class="job-info">
                <tr>
                    <td style="width:14%; font-weight:700;">Job No. &amp; Desc:</td>
                    <td style="width:36%;">${self.escapeHtml(jobNo)}</td>
                    <td style="width:14%; font-weight:700;">Customer Name:</td>
                    <td style="width:36%;">${self.escapeHtml(customer)}</td>
                </tr>
                <tr>
                    <td style="font-weight:700;">Job Incharge:</td>
                    <td>${self.escapeHtml(incharge)}</td>
                    <td style="font-weight:700;">Estimated Cost:</td>
                    <td>${self.escapeHtml(estCost)} &nbsp;&nbsp;|&nbsp;&nbsp; <b>Value of Job:</b> ${self.escapeHtml(valJob)}</td>
                </tr>
            </table>

            <table class="data-table">
                <thead>
                    <tr>
                        <th>Date</th>
                        <th>Tran. No.</th>
                        <th>Account Code</th>
                        <th>Account Name</th>
                        <th>Description</th>
                        <th style="text-align:right;">Debit</th>
                        <th style="text-align:right;">Credit</th>
                        <th style="text-align:right;">Profit / (Loss)</th>
                    </tr>
                </thead>
                <tbody>
                    ${rowsHtml}
                    <tr style="background:#f1f5f9; font-weight:bold;">
                        <td colspan="5" style="text-align:right;">Totals</td>
                        <td style="text-align:right;">${self.formatAmt(tot.debit, true)}</td>
                        <td style="text-align:right;">${self.formatAmt(tot.credit, true)}</td>
                        <td style="text-align:right; color:${totPlColor};">${self.formatPL(tot.pl)}</td>
                    </tr>
                </tbody>
            </table>
        </body></html>`;

        const win = window.open('', '_blank', 'width=1050,height=720');
        win.document.write(printContent);
        win.document.close();
        win.focus();
        setTimeout(() => win.print(), 400);
    }
};

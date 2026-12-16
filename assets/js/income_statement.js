window.IncomeStatement = {
    init: function() {
        const session = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
        this.companyId = session.company_id || sessionStorage.getItem('company_id') || 1;
        this.lastPrintHtml = '';
        this.cacheElements();
        this.bindEvents();
        this.setDefaultDates();
    },

    cacheElements: function() {
        this.radios = document.querySelectorAll('input[name="inc_date_filter"]');
        this.uptoDate = document.getElementById('inc_upto_date');
        this.fromDate = document.getElementById('inc_from_date');
        this.toDate = document.getElementById('inc_to_date');
        this.btnView = document.getElementById('inc_btn_view');
        this.btnPrint = document.getElementById('inc_btn_print');
        this.printArea = document.getElementById('inc_print_area');
    },

    bindEvents: function() {
        const self = this;
        this.radios.forEach(r => {
            r.addEventListener('change', () => {
                self.uptoDate.disabled = true;
                self.fromDate.disabled = true;
                self.toDate.disabled = true;

                if (r.value === 'upto') {
                    self.uptoDate.disabled = false;
                } else if (r.value === 'period') {
                    self.fromDate.disabled = false;
                    self.toDate.disabled = false;
                }
            });
        });

        this.btnView.addEventListener('click', () => {
            self.fetchAndRender();
        });
        if (this.btnPrint) {
            this.btnPrint.addEventListener('click', () => {
                self.openPrintWindow();
            });
        }
    },

    _ver: 'v2-modern',

    getLocalDateStr: function(d) {
        const dt = d || new Date();
        return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
    },

    setDefaultDates: function() {
        const today = this.getLocalDateStr(new Date());
        this.uptoDate.value = today;
        
        const firstDay = new Date();
        firstDay.setMonth(0, 1); // Jan 1st
        this.fromDate.value = this.getLocalDateStr(firstDay);
        this.toDate.value = today;
    },

    formatDate: function(dateStr) {
        if (!dateStr) return '';
        const d = new Date(dateStr);
        return d.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
    },

    formatNumber: function(num) {
        if (!num || isNaN(num)) return '0';
        const val = parseFloat(num);
        if (val < 0) {
            return '(' + Math.abs(val).toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 0 }) + ')';
        }
        return val.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 0 });
    },

    fetchAndRender: async function() {
        const filter = document.querySelector('input[name="inc_date_filter"]:checked').value;
        const upto = this.uptoDate.value;
        const from = this.fromDate.value;
        const to = this.toDate.value;

        let url = `api/income_statement.php?action=get_statement&company_id=${this.companyId}&date_filter=${filter}`;
        if (filter === 'upto') {
            if (!upto) return alert('Select Upto Date');
            url += `&upto_date=${upto}`;
        } else if (filter === 'period') {
            if (!from || !to) return alert('Select From and To Dates');
            url += `&from_date=${from}&to_date=${to}`;
        }

        this.btnView.style.opacity = '0.5';
        try {
            const r = await fetch(url);
            if (r.ok) {
                const res = await r.json();
                if (res.status === 'success') {
                    this.renderPrintView(res.data, res.period);
                } else {
                    alert('Error: ' + res.error);
                }
            } else {
                const errText = await r.text();
                alert('Server error (' + r.status + '): ' + errText);
            }
        } catch(e) {
            console.error(e);
            alert('Failed to fetch data');
        } finally {
            this.btnView.style.opacity = '1';
        }
    },

    renderPrintView: function(data, period) {
        // Build HTML
        let periodStr = 'For The Period Ended On ';
        if (period.to) {
            periodStr += this.formatDate(period.to);
        } else {
            periodStr += this.formatDate(this.getLocalDateStr(new Date()));
        }
        if (period.from && period.to) {
            periodStr = `For The Period From ${this.formatDate(period.from)} To ${this.formatDate(period.to)}`;
        }

        const session = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
        const compName = session.company_name || 'M/S SEASTONE PVC PIPE INDUSTRY';
        const actualLogo = (typeof window.getCompanyLogo === 'function') ? window.getCompanyLogo() : ((typeof logoData !== 'undefined' && logoData) ? logoData : 'assets/logos/logo.png');
        const baseUrl = window.location.origin + window.location.pathname.replace(/[^/]*$/, '');

        let html = `<!DOCTYPE html>
            <html>
            <head>
                <title>Income Statement</title>
                <base href="${baseUrl}">
                <style>
                    @page { margin: 0.5cm; }
                    body { font-family: Arial, sans-serif; font-size: 14px; color: #000; padding: 20px; margin: 0; }
                    .hdr { display:flex; align-items:center; justify-content:space-between; margin-bottom:15px; padding-bottom:10px; border-bottom:2px solid #000; }
                    .hdr-left { width:120px; }
                    .hdr-center { flex:1; text-align:center; }
                    .hdr-right { width:120px; text-align:right; }
                    .hdr h1 { margin:0; font-size:18px; text-transform: uppercase; color: #2a5879; }
                    .hdr h2 { margin:4px 0 0; font-size:16px; font-style: italic; color:#555; }
                    .hdr h4 { margin: 5px 0 0 0; font-size: 14px; font-style: italic; font-weight: normal; color:#555; }
                    
                    table { width: 100%; border-collapse: collapse; margin-top: 20px; }
                    th { text-align: right; font-style: italic; text-decoration: underline; padding-bottom: 15px; }
                    td { padding: 4px 0; }
                    .amount { text-align: right; width: 150px; }
                    
                    .section-title { font-weight: bold; font-style: italic; padding-top: 15px; }
                    .item-row td:first-child { padding-left: 20px; font-style: italic; font-size: 13px; }
                    
                    .subtotal-row td { font-weight: bold; font-style: italic; font-size: 15px; padding-top: 15px; }
                    .subtotal-amount { text-align: right; border-top: 1px solid #000; padding-top: 5px !important; }
                    
                    .final-row td { font-weight: bold; font-style: italic; font-size: 16px; padding: 10px 0; border-top: 1px solid #000; border-bottom: 2px solid #000; margin-top: 20px; }
                    .final-row td.amount { border-top: 1px solid #000; border-bottom: 2px solid #000; }
                    
                    .expense-total { border-top: 1px solid #000; padding-top: 5px; }
                </style>
            </head>
            <body>
                <div class="hdr">
                    <div class="hdr-left"><img src="${actualLogo}" style="max-height:60px;"></div>
                    <div class="hdr-center">
                        <h1>${compName}</h1>
                        <h2>Income Statement</h2>
                        <h4>${periodStr}</h4>
                    </div>
                    <div class="hdr-right"></div>
                </div>
                
                <table>
                    <thead>
                        <tr>
                            <th></th>
                            <th>Amount Rs.</th>
                        </tr>
                    </thead>
                    <tbody>
        `;

        // Helper to render sections
        const renderSection = (title, items) => {
            let total = 0;
            let secHtml = `<tr><td colspan="2" class="section-title">${title}</td></tr>`;
            if (items && items.length > 0) {
                items.forEach(item => {
                    secHtml += `<tr class="item-row">
                        <td>${item.account_name}</td>
                        <td class="amount">${this.formatNumber(item.balance)}</td>
                    </tr>`;
                    total += parseFloat(item.balance);
                });
            } else {
                // If empty, show 0 for the generic name
                secHtml += `<tr class="item-row">
                    <td>${title}</td>
                    <td class="amount">0</td>
                </tr>`;
            }
            return { html: secHtml, total: total };
        };

        // Render Income
        let revenue = renderSection('Income', data['Revenue']);
        html += revenue.html;

        // Render Cost of Sales
        let cogs = renderSection('Cost of Sales', data['Cost of Sales']);
        // If empty, just show 'Cost of Sales' with 0. The screenshot shows this explicitly.
        html += cogs.html;

        // Gross Profit
        let grossProfit = revenue.total + cogs.total;
        html += `
            <tr class="subtotal-row">
                <td style="text-align: center; padding-right: 50px;">Gross Profit / (Loss)</td>
                <td class="subtotal-amount amount">${this.formatNumber(grossProfit)}</td>
            </tr>
        `;

        // Render other sections
        let otherInc = renderSection('Other Income', data['Other Operating Income']);
        html += otherInc.html;

        let opExp = renderSection('Operating Expenses', data['Administrative Expenses']);
        // In the screenshot they have "Marketing & Distribution Expenses" under Operating Expenses. 
        // Let's add them all to Operating Expenses
        if (data['Marketing & Distribution Expenses'] && data['Marketing & Distribution Expenses'].length > 0) {
            data['Marketing & Distribution Expenses'].forEach(item => {
                opExp.html += `<tr class="item-row">
                    <td>${item.account_name}</td>
                    <td class="amount">${this.formatNumber(item.balance)}</td>
                </tr>`;
                opExp.total += parseFloat(item.balance);
            });
        } else {
            opExp.html += `<tr class="item-row">
                <td>Marketing & Distribution Expenses</td>
                <td class="amount">0</td>
            </tr>`;
        }
        html += opExp.html;

        let finExp = renderSection('Financial Expenses', data['Financial Expenses']);
        html += finExp.html;

        let othExp = renderSection('Other Expenses', data['Other Expenses']);
        html += othExp.html;

        let tax = renderSection('Taxation', data['Taxation']);
        html += tax.html;

        let totalExpenses = opExp.total + finExp.total + othExp.total + tax.total;
        
        // Show total expenses below taxation like in screenshot
        html += `
            <tr>
                <td></td>
                <td class="amount" style="border-top: 1px solid #000; padding-top: 5px;">${this.formatNumber(totalExpenses)}</td>
            </tr>
        `;

        let netProfit = grossProfit + otherInc.total + totalExpenses;

        // Net Profit
        html += `
            <tr class="final-row">
                <td style="text-align: center; padding-right: 50px;">Net Profit / (Loss) for the Period</td>
                <td class="amount">${this.formatNumber(netProfit)}</td>
            </tr>
        `;

        html += `
                    </tbody>
                </table>
            </body>
            </html>
        `;

        this.lastPrintHtml = html;

        // Render Modern KPI Cards + Collapsible Section Cards inside #inc_print_area
        if (this.printArea) {
            const sections = [
                { id: 'rev', title: 'Income / Revenue', items: data['Revenue'] || [], total: revenue.total, color: '#0369a1' },
                { id: 'cogs', title: 'Cost of Sales', items: data['Cost of Sales'] || [], total: cogs.total, color: '#b45309' },
                { id: 'other_inc', title: 'Other Operating Income', items: data['Other Operating Income'] || [], total: otherInc.total, color: '#0e7490' },
                { id: 'op_exp', title: 'Operating Expenses (Admin & Marketing)', items: [...(data['Administrative Expenses'] || []), ...(data['Marketing & Distribution Expenses'] || [])], total: opExp.total, color: '#c2410c' },
                { id: 'fin_exp', title: 'Financial Expenses', items: data['Financial Expenses'] || [], total: finExp.total, color: '#9f1239' },
                { id: 'oth_exp', title: 'Other Expenses', items: data['Other Expenses'] || [], total: othExp.total, color: '#6d28d9' },
                { id: 'tax', title: 'Taxation', items: data['Taxation'] || [], total: tax.total, color: '#475569' }
            ];

            const kpiCard = (label, val, accentColor) => `
                <div style="background: #ffffff; border: 1px solid #e2e8f0; border-top: 3px solid ${accentColor}; border-radius: 7px; padding: 10px 14px; box-shadow: 0 1px 4px rgba(15,23,42,0.04);">
                    <div style="font-size: 10px; font-weight: 800; color: #64748b; text-transform: uppercase;">${label}</div>
                    <div style="font-size: 16px; font-weight: 800; color: ${val < 0 ? '#dc2626' : accentColor}; margin-top: 4px;">Rs. ${this.formatNumber(val)}</div>
                </div>
            `;

            const secCards = sections.map(s => `
                <div style="border: 1px solid #e2e8f0; border-radius: 6px; overflow: hidden; margin-bottom: 8px;">
                    <div onclick="const b=document.getElementById('incSec_${s.id}'); const i=document.getElementById('incIcon_${s.id}'); const show=b.style.display==='none'; b.style.display=show?'block':'none'; i.textContent=show?'[-]':'[+]';" style="background: #f8fafc; padding: 7px 12px; display: flex; justify-content: space-between; align-items: center; cursor: pointer; user-select: none;">
                        <div style="display: flex; align-items: center; gap: 8px;">
                            <span id="incIcon_${s.id}" style="font-weight: 800; color: ${s.color}; width: 18px;">[+]</span>
                            <span style="font-weight: 800; font-size: 12px; color: #0f172a;">${s.title}</span>
                            <span style="font-size: 10px; color: #64748b;">(${s.items.length})</span>
                        </div>
                        <span style="font-weight: 800; font-size: 12px; color: ${s.total < 0 ? '#dc2626' : s.color};">Rs. ${this.formatNumber(s.total)}</span>
                    </div>
                    <div id="incSec_${s.id}" style="display: none;">
                        ${s.items.length === 0 ? `<div style="padding: 8px 14px; color: #94a3b8; font-style: italic; font-size: 11px;">No activity recorded.</div>` : `
                            <table style="width: 100%; border-collapse: collapse; font-size: 11.5px;">
                                <tbody>
                                    ${s.items.map(it => `
                                        <tr class="inc-acc-row" data-acc-id="${it.account_id || ''}" data-acc-code="${String(it.account_code || '').replace(/"/g, '&quot;')}" data-acc-name="${String(it.account_name || '').replace(/"/g, '&quot;')}" title="Double-click to open Account Ledger" style="border-top: 1px solid #f1f5f9; cursor: pointer;">
                                            <td style="padding: 5px 14px; color: #64748b; width: 100px; font-family: monospace;">${it.account_code || ''}</td>
                                            <td style="padding: 5px 10px; color: #1e293b;">${it.account_name}</td>
                                            <td style="padding: 5px 14px; text-align: right; font-weight: 600; color: ${parseFloat(it.balance) < 0 ? '#dc2626' : '#0f172a'};">Rs. ${this.formatNumber(it.balance)}</td>
                                        </tr>
                                    `).join('')}
                                </tbody>
                            </table>
                        `}
                    </div>
                </div>
            `).join('');

            this.printArea.innerHTML = `
                <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px; padding-bottom: 8px; border-bottom: 2px solid var(--theme-primary, #1F4E79);">
                    <div>
                        <div style="font-size: 15px; font-weight: 800; color: var(--theme-primary, #1F4E79);">${compName}</div>
                        <div style="font-size: 11.5px; color: #64748b; font-weight: 600;">Income Statement &bull; ${periodStr}</div>
                    </div>
                    <button type="button" onclick="const open=this.dataset.open!=='1'; this.dataset.open=open?'1':'0'; this.textContent=open?'Collapse All':'Expand All'; document.querySelectorAll('[id^=incSec_]').forEach(el=>el.style.display=open?'block':'none'); document.querySelectorAll('[id^=incIcon_]').forEach(el=>el.textContent=open?'[-]':'[+]');" style="background: #f8fafc; color: var(--theme-primary, #1F4E79); border: 1px solid #cbd5e1; padding: 4px 10px; border-radius: 5px; font-size: 11px; font-weight: 700; cursor: pointer;">Expand All</button>
                </div>
                <div style="display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; margin-bottom: 14px;">
                    ${kpiCard('Total Revenue', revenue.total, 'var(--theme-primary, #1F4E79)')}
                    ${kpiCard('Gross Profit / (Loss)', grossProfit, '#0284c7')}
                    ${kpiCard('Total Expenses', totalExpenses, '#ea580c')}
                    ${kpiCard('Net Profit / (Loss)', netProfit, netProfit >= 0 ? '#15803d' : '#dc2626')}
                </div>
                ${secCards}
            `;
            this.printArea.style.display = 'block';
            this.bindAccountRowEvents();
        }
        if (this.btnPrint) {
            this.btnPrint.style.display = 'inline-flex';
        }
    },

    bindAccountRowEvents: function() {
        if (!this.printArea) return;
        const rows = Array.from(this.printArea.querySelectorAll('tr.inc-acc-row'));
        rows.forEach(tr => {
            tr.addEventListener('click', () => {
                rows.forEach(r => r.classList.remove('selected'));
                tr.classList.add('selected');
            });
            tr.addEventListener('dblclick', () => {
                this.openAccountLedger(tr.dataset.accId, tr.dataset.accCode, tr.dataset.accName);
            });
        });
    },

    openAccountLedger: function(accountId, accountCode, accountName) {
        if (!accountId && !accountCode) return;
        if (window.hideAllDropdowns) window.hideAllDropdowns();
        if (typeof openModularPopup !== 'function') return;
        openModularPopup('Navigation/Reports/view_account_ledger.html', 'fa-book', 'Account Ledger', () => {
            if (window.AccountLedgerModule) {
                window.AccountLedgerModule.init();
                setTimeout(() => {
                    if (typeof window.AccountLedgerModule.selectAccount === 'function') {
                        window.AccountLedgerModule.selectAccount(accountId, accountCode, accountName);
                    }
                    if (typeof window.AccountLedgerModule.fetchLedger === 'function') {
                        window.AccountLedgerModule.fetchLedger();
                    }
                }, 500);
            }
        }, 'View Account Ledger', true, true);
    },

    openPrintWindow: function() {
        if (!this.lastPrintHtml) return alert('Please click View first.');
        const printWin = window.open('', '_blank', 'width=850,height=650');
        if (!printWin) return alert('Popup blocked by browser. Please allow popups to print.');
        printWin.document.write(this.lastPrintHtml);
        printWin.document.close();
        printWin.focus();
        setTimeout(() => {
            printWin.print();
        }, 500);
    }
};

IncomeStatement.init();

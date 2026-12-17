window.AccountsPayableAgingModule = {
    reportData: [],
    selectedIndex: -1,
    vendorData: [],

    init: async function() {
        const self = window.AccountsPayableAgingModule;
        self.bindEvents();
        await self.fetchInitialData();
        self.setupSmartSearch();
        self.updateHeaders();
    },

    formatAmt: function(val) {
        const num = parseFloat(val || 0);
        if (isNaN(num)) return '0.00';
        return num.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    },

    escapeHtml: function(str) {
        return String(str ?? '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    },

    bindEvents: function() {
        const self = window.AccountsPayableAgingModule;

        document.getElementById('apa_btn_display').onclick = self.fetchReport;
        document.getElementById('apa_btn_print').onclick = self.printReport;

        // Vendor mode radio
        document.getElementById('apa_all_vendors').onchange = self.toggleVendorInputs;
        document.getElementById('apa_select_vendor').onchange = self.toggleVendorInputs;

        // Gap mode radio -> auto-fetch
        document.getElementById('apa_gap_10').onchange = () => { self.updateHeaders(); self.fetchReport(); };
        document.getElementById('apa_gap_30').onchange = () => { self.updateHeaders(); self.fetchReport(); };

        // Scoped keyboard navigation
        const rootEl = document.getElementById('apa_root');
        if (rootEl) {
            rootEl.addEventListener('keydown', (e) => {
                if (e.target.closest('input, select, textarea')) return;
                const navKeys = ['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', 'Home', 'End'];
                if (!navKeys.includes(e.key)) return;

                const tbody = document.getElementById('apa_tbody');
                const rows = tbody ? Array.from(tbody.querySelectorAll('tr')) : [];
                if (!rows.length) return;

                e.preventDefault();
                e.stopPropagation();

                const curIdx = rows.findIndex(r => r.classList.contains('selected'));
                const container = document.getElementById('apa_scroll_body');
                const rowH = rows[0] ? (rows[0].offsetHeight || 22) : 22;
                const pageStep = container ? Math.max(10, Math.floor(container.clientHeight / rowH) - 1) : 12;

                let targetIdx = curIdx;
                if (e.key === 'ArrowDown') {
                    targetIdx = curIdx < 0 ? 0 : Math.min(rows.length - 1, curIdx + 1);
                } else if (e.key === 'ArrowUp') {
                    targetIdx = curIdx < 0 ? 0 : Math.max(0, curIdx - 1);
                } else if (e.key === 'PageDown') {
                    targetIdx = curIdx < 0 ? Math.min(rows.length - 1, pageStep) : Math.min(rows.length - 1, curIdx + pageStep);
                } else if (e.key === 'PageUp') {
                    targetIdx = curIdx < 0 ? 0 : Math.max(0, curIdx - pageStep);
                } else if (e.key === 'Home') {
                    targetIdx = 0;
                } else if (e.key === 'End') {
                    targetIdx = rows.length - 1;
                }

                rows[targetIdx].click();
                rows[targetIdx].scrollIntoView({ block: 'nearest' });
            });
        }
    },

    toggleVendorInputs: function() {
        const disabled = document.getElementById('apa_all_vendors').checked;
        const codeInput = document.getElementById('apa_vendor_code');
        const nameInput = document.getElementById('apa_vendor_name');
        codeInput.disabled = disabled;
        nameInput.disabled = disabled;
        
        if(disabled) {
            codeInput.value = '';
            nameInput.value = '';
            codeInput.removeAttribute('data-id');
        } else {
            codeInput.focus();
        }
    },

    updateHeaders: function() {
        const gapType = document.querySelector('input[name="apa_gap_mode"]:checked').value;
        if (gapType === "10") {
            document.getElementById('apa_th_gap1').innerText = "0-10 Days";
            document.getElementById('apa_th_gap2').innerText = "11-20 Days";
            document.getElementById('apa_th_gap3').innerText = "21-30 Days";
            document.getElementById('apa_th_gap4').innerText = "Above 30 Days";
        } else {
            document.getElementById('apa_th_gap1').innerText = "0-30 Days";
            document.getElementById('apa_th_gap2').innerText = "31-60 Days";
            document.getElementById('apa_th_gap3').innerText = "61-90 Days";
            document.getElementById('apa_th_gap4').innerText = "Above 90 Days";
        }
    },

    fetchInitialData: async function() {
        const self = window.AccountsPayableAgingModule;
        const session = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
        const companyId = window.selectedCompanyId || session.company_id || 1;
        // Fetch vendors for smart search
        try {
            const res = await fetch(`api/maintain.php?action=get_vendors&company_id=${companyId}`);
            if (res.ok) {
                const data = await res.json();
                if(!data.error) self.vendorData = data;
            }
        } catch (e) {
            console.error(e);
        }
    },

    setupSmartSearch: function() {
        const self = window.AccountsPayableAgingModule;

        function renderSugg(inputEl, suggestEl, data, field1, field2, onSelect) {
            inputEl.oninput = () => {
                const q = inputEl.value.toLowerCase();
                suggestEl.innerHTML = '';
                if (!q) { suggestEl.style.display = 'none'; return; }
                const matches = data.filter(d => 
                    (d[field1] && d[field1].toLowerCase().includes(q)) || 
                    (d[field2] && d[field2].toLowerCase().includes(q))
                ).slice(0, 20);

                if (matches.length > 0) {
                    matches.forEach((m, idx) => {
                        const div = document.createElement('div');
                        div.innerText = `${m[field1]} - ${m[field2]}`;
                        div.dataset.index = idx;
                        div.onmousedown = () => {
                            onSelect(m);
                            suggestEl.style.display = 'none';
                        };
                        suggestEl.appendChild(div);
                    });
                    suggestEl.style.display = 'block';
                    suggestEl.dataset.activeIndex = -1;
                } else {
                    suggestEl.style.display = 'none';
                }
            };
            
            inputEl.onkeydown = (e) => {
                let items = suggestEl.querySelectorAll('div');
                let active = parseInt(suggestEl.dataset.activeIndex || -1);
                if (e.key === 'ArrowDown') {
                    active = (active + 1) % items.length;
                    suggestEl.dataset.activeIndex = active;
                    updateActiveSugg(items, active);
                    e.preventDefault();
                } else if (e.key === 'ArrowUp') {
                    active = (active - 1 + items.length) % items.length;
                    suggestEl.dataset.activeIndex = active;
                    updateActiveSugg(items, active);
                    e.preventDefault();
                } else if (e.key === 'Enter' && active > -1) {
                    items[active].onmousedown();
                    e.preventDefault();
                }
            };
            
            inputEl.onblur = () => { setTimeout(() => suggestEl.style.display = 'none', 150); };
            
            function updateActiveSugg(items, index) {
                items.forEach((item, i) => {
                    item.classList.toggle('active', i === index);
                    if (i === index) item.scrollIntoView({block: 'nearest'});
                });
            }
        }

        const vc = document.getElementById('apa_vendor_code');
        const vcs = document.getElementById('apa_vendor_suggest_code');
        const vn = document.getElementById('apa_vendor_name');
        const vns = document.getElementById('apa_vendor_suggest_name');

        function setVendor(m) {
            vc.value = m.code;
            vc.setAttribute('data-id', m.id);
            vn.value = m.name;
        }

        renderSugg(vc, vcs, self.vendorData, 'code', 'name', setVendor);
        renderSugg(vn, vns, self.vendorData, 'name', 'code', setVendor);
    },

    fetchReport: async function() {
        const self = window.AccountsPayableAgingModule;
        
        let url = `api/accounts_payable_aging.php?action=get_aging_data`;
        
        if (document.getElementById('apa_select_vendor').checked) {
            const vendorId = document.getElementById('apa_vendor_code').getAttribute('data-id');
            if (!vendorId) {
                alert("Please select a valid vendor.");
                return;
            }
            url += `&vendor_id=${vendorId}`;
        }
        
        const gapMode = document.querySelector('input[name="apa_gap_mode"]:checked').value;
        url += `&gap_mode=${gapMode}`;

        try {
            const res = await fetch(url);
            if (res.ok) {
                const data = await res.json();
                if (data.error) {
                    alert(data.error);
                } else {
                    self.reportData = data;
                    self.selectedIndex = -1;
                    self.renderMainGrid();
                }
            } else {
                alert("Failed to fetch data.");
            }
        } catch (e) {
            console.error(e);
            alert("Error fetching data.");
        }
    },

    renderMainGrid: function() {
        const self = window.AccountsPayableAgingModule;
        const tbody = document.getElementById('apa_tbody');
        tbody.innerHTML = '';
        
        let tGap1=0, tGap2=0, tGap3=0, tGap4=0, tBal=0;

        const formatDate = (dStr) => {
            if (!dStr) return '';
            const d = new Date(dStr);
            if (isNaN(d.getTime())) return dStr;
            return d.toLocaleDateString('en-GB').replace(/\//g, '-');
        };

        const grpChk = document.getElementById('apa_chk_group');
        const toggleBtn = document.getElementById('apa_btn_toggle_all');
        if (grpChk && !grpChk.dataset.bound) {
            grpChk.dataset.bound = '1';
            grpChk.addEventListener('change', () => {
                if (toggleBtn) toggleBtn.style.display = grpChk.checked ? 'inline-block' : 'none';
                self.renderMainGrid();
            });
        }
        if (toggleBtn && !toggleBtn.dataset.bound) {
            toggleBtn.dataset.bound = '1';
            toggleBtn.addEventListener('click', () => {
                self.allGroupsExpanded = !self.allGroupsExpanded;
                toggleBtn.textContent = self.allGroupsExpanded ? 'Collapse All' : 'Expand All';
                self.renderMainGrid();
            });
        }

        const buildRow = (row, idx) => {
            const tr = document.createElement('tr');
            tr.onclick = () => {
                self.selectedIndex = idx;
                self.updateGridSelection();
                const rootEl = document.getElementById('apa_root');
                if (rootEl && document.activeElement !== rootEl) rootEl.focus({ preventScroll: true });
            };

            tr.innerHTML = `
                <td style="text-align:center;"></td>
                <td>${self.escapeHtml(row.vendor_code || '')}</td>
                <td title="${self.escapeHtml(row.vendor_name || '')}">${self.escapeHtml(row.vendor_name || '')}</td>
                <td style="text-align: center;">${self.escapeHtml(row.invoice_no || '')}</td>
                <td style="text-align: center;">${formatDate(row.invoice_date)}</td>
                <td style="text-align: center;">${row.days}</td>
                <td style="text-align: right;">${self.formatAmt(row.invoice_amount)}</td>
                <td style="text-align: right;">${row.gap1 > 0 ? self.formatAmt(row.gap1) : ''}</td>
                <td style="text-align: right;">${row.gap2 > 0 ? self.formatAmt(row.gap2) : ''}</td>
                <td style="text-align: right;">${row.gap3 > 0 ? self.formatAmt(row.gap3) : ''}</td>
                <td style="text-align: right;">${row.gap4 > 0 ? self.formatAmt(row.gap4) : ''}</td>
                <td style="text-align: right;">${self.formatAmt(row.balance_amt)}</td>
            `;
            return tr;
        };

        self.reportData.forEach((row) => {
            tGap1 += parseFloat(row.gap1 || 0);
            tGap2 += parseFloat(row.gap2 || 0);
            tGap3 += parseFloat(row.gap3 || 0);
            tGap4 += parseFloat(row.gap4 || 0);
            tBal  += parseFloat(row.balance_amt || 0);
        });

        if (typeof window.renderGroupedAgingTable === 'function' && grpChk && grpChk.checked) {
            window.renderGroupedAgingTable({
                tbody,
                data: self.reportData,
                isGrouped: true,
                allExpanded: !!self.allGroupsExpanded,
                codeField: 'vendor_code',
                nameField: 'vendor_name',
                buildRowFn: buildRow
            });
        } else {
            const frag = document.createDocumentFragment();
            for (let idx = 0; idx < self.reportData.length; idx++) {
                frag.appendChild(buildRow(self.reportData[idx], idx));
            }
            tbody.appendChild(frag);
        }

        document.getElementById('apa_tot_gap1').innerText = self.formatAmt(tGap1);
        document.getElementById('apa_tot_gap2').innerText = self.formatAmt(tGap2);
        document.getElementById('apa_tot_gap3').innerText = self.formatAmt(tGap3);
        document.getElementById('apa_tot_gap4').innerText = self.formatAmt(tGap4);
        document.getElementById('apa_tot_bal').innerText = self.formatAmt(tBal);
    },

    updateGridSelection: function() {
        const self = window.AccountsPayableAgingModule;
        const tbody = document.getElementById('apa_tbody');
        const rows = tbody.querySelectorAll('tr');
        rows.forEach((r, idx) => {
            if (idx === self.selectedIndex) {
                r.classList.add('selected');
                r.cells[0].innerHTML = '<div class="apa-row-pointer"></div>';
            } else {
                r.classList.remove('selected');
                r.cells[0].innerHTML = '';
            }
        });
    },

    printReport: async function() {
        const self = window.AccountsPayableAgingModule;
        if (self.reportData.length === 0) {
            alert("No data to print.");
            return;
        }

        const session = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
        const companyId = window.selectedCompanyId || session.company_id || 1;
        const userName = session.name || session.username || 'User';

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
        } catch(e) { console.error('Could not fetch company info for print:', e); }

        const companyName = companyInfo.name || session.company_name || 'SOFTIFYX TECHNOLOGIES';
        const actualLogo = (typeof window.getCompanyLogo === 'function') ? window.getCompanyLogo() : ((typeof logoData !== 'undefined' && logoData) ? logoData : 'assets/logos/logo.png');
        const logoImg = `<img src="${actualLogo}" style="max-height:60px; display:inline-block;">`;

        let contactParts = [];
        if (companyInfo.address) contactParts.push(companyInfo.address);
        if (companyInfo.phone)   contactParts.push('Phone: ' + companyInfo.phone);
        if (companyInfo.email)   contactParts.push('Email: ' + companyInfo.email);
        const contactLine = contactParts.length > 0
            ? `<div style="font-size:11px; color:#555; margin-top:2px; font-weight:normal;">${contactParts.join(' | ')}</div>`
            : '';

        const gapType = document.querySelector('input[name="apa_gap_mode"]:checked').value;
        const gap1Header = gapType === "10" ? "0-10 Days" : "0-30 Days";
        const gap2Header = gapType === "10" ? "11-20 Days" : "31-60 Days";
        const gap3Header = gapType === "10" ? "21-30 Days" : "61-90 Days";
        const gap4Header = gapType === "10" ? "Above 30 Days" : "Above 90 Days";

        const formatDate = (dStr) => {
            if (!dStr) return '';
            const d = new Date(dStr);
            if (isNaN(d.getTime())) return dStr;
            return d.toLocaleDateString('en-GB').replace(/\//g, '-');
        };

        let html = `
            <!DOCTYPE html>
            <html>
            <head>
                <title>Accounts Payables Aging</title>
                <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/5.15.4/css/all.min.css">
                <style>
                    @page { size: A4 portrait; margin: 0; }
                    body { font-family: 'Segoe UI', Arial, sans-serif; font-size: 11px; color: #333; line-height: 1.4; margin-top: 2mm; margin-bottom: 5mm; margin-left: 5mm; margin-right: 5mm; padding: 5px; background: white; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
                    
                    .header-area { display: flex; justify-content: space-between; border-bottom: 2px solid #1F4E79; padding-bottom: 10px; margin-bottom: 15px; }
                    .logo-box { width: 100px; height: 100px; display: flex; align-items: center; justify-content: center; }
                    .logo-box img { max-width: 100%; max-height: 100%; object-fit: contain; }
                    
                    .company-info { flex: 1; padding-left: 20px; display: flex; flex-direction: column; justify-content: center; }
                    .company-name { color: #1F4E79; font-size: 22px; font-weight: bold; margin: 0 0 10px 0; text-transform: uppercase; }
                    .company-contacts { font-size: 9px; line-height: 1.6; }
                    .company-contacts i { color: #1F4E79; width: 12px; text-align: center; margin-right: 3px; }
                    .contact-row { display: flex; align-items: center; gap: 15px; margin-bottom: 4px; }
                    
                    .invoice-badge-area { text-align: right; min-width: 150px; display: flex; flex-direction: column; align-items: flex-end; justify-content: center; }
                    .invoice-title { color: #1F4E79; font-size: 14px; font-weight: bold; margin-bottom: 5px; text-transform: uppercase; text-align: right; width: 100%; }
                    .invoice-type-badge { background: #FF8C00; color: white; padding: 4px 10px; font-size: 10px; font-weight: bold; border-radius: 4px; display: inline-block; text-transform: uppercase; }

                    table { width: 100%; border-collapse: collapse; margin-bottom: 15px; table-layout: auto; }
                    th { border: 1px solid #333; background: #f1f5f9; padding: 6px 4px; text-align: center; font-size: 11px; }
                    td { padding: 5px; border: 1px solid #333; }
                    
                    .text-left { text-align: left; }
                    .text-right { text-align: right; }
                    .tot-row td { font-weight: bold; background-color: #f1f5f9; border-top: 2px solid #333; }
                </style>
            </head>
            <body>
                <div class="header-area">
                    <div class="logo-box">
                        ${logoImg}
                    </div>
                    <div class="company-info">
                        <div class="company-name">${companyName}</div>
                        <div class="company-contacts">
                            <div class="contact-row">
                                <span><i class="fas fa-map-marker-alt"></i> ${companyInfo.address || 'Plot No: 192/8, Road No: L-11, Industrial Estate Gadoon Amazai, Peshawar'}</span>
                            </div>
                            <div class="contact-row">
                                <span><i class="fas fa-phone-alt"></i> ${companyInfo.phone || '+92 348 7240256'}</span>
                                <span><i class="fas fa-envelope"></i> ${companyInfo.email || 'info@seastonepipes.com'}</span>
                            </div>
                        </div>
                    </div>
                    <div class="invoice-badge-area">
                        <div class="invoice-title">ACCOUNTS PAYABLE AGING</div>
                        <div class="invoice-type-badge">REPORT</div>
                    </div>
                </div>
                
                <table>
                    <thead>
                        <tr>
                            <th style="width: 7%;">Account Code</th>
                            <th class="text-left" style="width: 26%;">Vendor</th>
                            <th style="width: 6%;">Invoice No.</th>
                            <th style="width: 7%;">Date</th>
                            <th style="width: 4%;">Days</th>
                            <th class="text-right" style="width: 8%;">Invoice Amount</th>
                            <th class="text-right" style="width: 8%;">${gap1Header}</th>
                            <th class="text-right" style="width: 8%;">${gap2Header}</th>
                            <th class="text-right" style="width: 8%;">${gap3Header}</th>
                            <th class="text-right" style="width: 9%;">${gap4Header}</th>
                            <th class="text-right" style="width: 9%;">Balance Amount</th>
                        </tr>
                    </thead>
                    <tbody>
        `;

        let tGap1=0, tGap2=0, tGap3=0, tGap4=0, tBal=0;

        self.reportData.forEach(row => {
            html += `
                <tr>
                    <td>${row.vendor_code || ''}</td>
                    <td class="text-left">${row.vendor_name || ''}</td>
                    <td>${row.invoice_no || ''}</td>
                    <td>${formatDate(row.invoice_date)}</td>
                    <td>${row.days}</td>
                    <td class="text-right">${self.formatAmt(row.invoice_amount)}</td>
                    <td class="text-right">${row.gap1 > 0 ? self.formatAmt(row.gap1) : ''}</td>
                    <td class="text-right">${row.gap2 > 0 ? self.formatAmt(row.gap2) : ''}</td>
                    <td class="text-right">${row.gap3 > 0 ? self.formatAmt(row.gap3) : ''}</td>
                    <td class="text-right">${row.gap4 > 0 ? self.formatAmt(row.gap4) : ''}</td>
                    <td class="text-right">${self.formatAmt(row.balance_amt)}</td>
                </tr>
            `;
            tGap1 += parseFloat(row.gap1 || 0);
            tGap2 += parseFloat(row.gap2 || 0);
            tGap3 += parseFloat(row.gap3 || 0);
            tGap4 += parseFloat(row.gap4 || 0);
            tBal  += parseFloat(row.balance_amt || 0);
        });

        html += `
                    </tbody>
                    <tfoot>
                        <tr class="tot-row">
                            <td colspan="6" class="text-right">Totals Rs.</td>
                            <td class="text-right">${self.formatAmt(tGap1)}</td>
                            <td class="text-right">${self.formatAmt(tGap2)}</td>
                            <td class="text-right">${self.formatAmt(tGap3)}</td>
                            <td class="text-right">${self.formatAmt(tGap4)}</td>
                            <td class="text-right">${self.formatAmt(tBal)}</td>
                        </tr>
                    </tfoot>
                </table>
                <div style="display:flex; justify-content:space-between; color:#777; font-size:9px; margin-top:15px; font-style:italic;">
                    <span>Printed by: ${userName}</span>
                    <span>Generated: ${new Date().toLocaleString()} | SoftifyX ERP</span>
                </div>
                <script>
                    window.onload = function() { window.print(); window.close(); }
                </script>
            </body>
            </html>
        `;

        const printWin = window.open('', '_blank');
        printWin.document.write(html);
        printWin.document.close();
    }
};

window.AccountsReceivableAgingModule = {
    reportData: [],
    selectedIndex: -1,
    customerData: [],
    _ddRebuild: null,

    formatAmt: function(amt) {
        return parseFloat(amt || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    },

    init: async function() {
        const self = window.AccountsReceivableAgingModule;
        self.selectedIndex = -1;
        self.enhanceSelect();
        self.bindEvents();
        await self.fetchInitialData();
        self.setupSmartSearch();
        self.updateHeaders();
    },

    enhanceSelect: function() {
        const self = window.AccountsReceivableAgingModule;
        const selectEl = document.getElementById('ara_employee_id');
        if (!selectEl || selectEl.dataset.araEnhanced === '1') return;
        selectEl.dataset.araEnhanced = '1';

        if (!document.body.dataset.araDdDocBound) {
            document.body.dataset.araDdDocBound = '1';
            document.addEventListener('click', (e) => {
                if (!e.target.closest('.ara-dd')) {
                    document.querySelectorAll('#ara_root .ara-dd.open').forEach(dd => dd.classList.remove('open'));
                }
            });
        }

        const dd = document.createElement('div');
        dd.className = 'ara-dd' + (selectEl.disabled ? ' disabled' : '');

        const trigger = document.createElement('div');
        trigger.className = 'ara-dd-trigger';
        trigger.tabIndex = selectEl.disabled ? -1 : 0;

        const textSpan = document.createElement('span');
        textSpan.className = 'ara-dd-text';

        const arrow = document.createElement('i');
        arrow.className = 'fas fa-chevron-down ara-dd-arrow';

        trigger.appendChild(textSpan);
        trigger.appendChild(arrow);

        const menu = document.createElement('div');
        menu.className = 'ara-dd-menu';

        const searchWrap = document.createElement('div');
        searchWrap.className = 'ara-dd-search-wrap';
        const searchInput = document.createElement('input');
        searchInput.type = 'text';
        searchInput.className = 'ara-dd-search';
        searchInput.placeholder = 'Search...';
        searchWrap.appendChild(searchInput);

        const list = document.createElement('div');
        list.className = 'ara-dd-list';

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
                item.className = 'ara-dd-option' + (opt.value === selectEl.value ? ' selected' : '');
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
            textSpan.textContent = selectedOpt ? selectedOpt.textContent : 'Select Employee...';

            if (!syncOnly) {
                renderList(searchInput.value);
            } else {
                list.querySelectorAll('.ara-dd-option').forEach(o => {
                    o.classList.toggle('selected', o.dataset.value === selectEl.value);
                });
            }
        };

        self._ddRebuild = syncUI;
        selectEl.addEventListener('change', () => syncUI(true));

        searchInput.addEventListener('click', e => e.stopPropagation());
        searchInput.addEventListener('input', () => renderList(searchInput.value));
        searchInput.addEventListener('keydown', (e) => {
            const opts = Array.from(list.querySelectorAll('.ara-dd-option'));
            if (e.key === 'Escape') { dd.classList.remove('open'); trigger.focus(); return; }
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

    bindEvents: function() {
        const self = window.AccountsReceivableAgingModule;

        document.getElementById('ara_btn_display').onclick = self.fetchReport;
        
        document.getElementById('ara_btn_print').onclick = self.printReport;

        // customer mode radio
        document.getElementById('ara_all_customers').onchange = self.togglecustomerInputs;
        document.getElementById('ara_select_customer').onchange = self.togglecustomerInputs;

        // employee checkbox
        document.getElementById('ara_use_employee').onchange = function() {
            const empSel = document.getElementById('ara_employee_id');
            empSel.disabled = !this.checked;
            if (!this.checked) empSel.value = '';
            if (typeof self._ddRebuild === 'function') self._ddRebuild(true);
        };

        // Gap mode radio -> auto-fetch updated aging buckets
        document.getElementById('ara_gap_10').onchange = () => { self.updateHeaders(); self.fetchReport(); };
        document.getElementById('ara_gap_30').onchange = () => { self.updateHeaders(); self.fetchReport(); };

        // Scoped Navigation on #ara_root (instead of global document leak)
        const root = document.getElementById('ara_root');
        if (root && !root.dataset.keyNavBound) {
            root.dataset.keyNavBound = '1';
            root.addEventListener('keydown', self.handleKeydown, true);
        }
    },

    togglecustomerInputs: function() {
        const disabled = document.getElementById('ara_all_customers').checked;
        const codeInput = document.getElementById('ara_customer_code');
        const nameInput = document.getElementById('ara_customer_name');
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
        const gapType = document.querySelector('input[name="ara_gap_mode"]:checked').value;
        if (gapType === "10") {
            document.getElementById('ara_th_gap1').innerText = "0-10 Days";
            document.getElementById('ara_th_gap2').innerText = "11-20 Days";
            document.getElementById('ara_th_gap3').innerText = "21-30 Days";
            document.getElementById('ara_th_gap4').innerText = "Above 30 Days";
        } else {
            document.getElementById('ara_th_gap1').innerText = "0-30 Days";
            document.getElementById('ara_th_gap2').innerText = "31-60 Days";
            document.getElementById('ara_th_gap3').innerText = "61-90 Days";
            document.getElementById('ara_th_gap4').innerText = "Above 90 Days";
        }
    },

    fetchInitialData: async function() {
        const self = window.AccountsReceivableAgingModule;
        const session = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
        const companyId = window.selectedCompanyId || session.company_id || 1;

        await Promise.all([
            fetch(`api/maintain.php?action=get_all_customers&company_id=${companyId}`)
                .then(res => res.ok ? res.json() : null)
                .then(data => { if (data && !data.error) self.customerData = data; })
                .catch(e => console.error(e)),
            fetch(`api/maintain.php?action=get_employees&company_id=${companyId}`)
                .then(res => res.ok ? res.json() : null)
                .then(data => {
                    if (data && !data.error && Array.isArray(data)) {
                        const sel = document.getElementById('ara_employee_id');
                        if (sel) {
                            sel.innerHTML = '<option value="">Select Employee...</option>' +
                                data.map(emp => `<option value="${emp.id}">${emp.name}</option>`).join('');
                            if (typeof self._ddRebuild === 'function') self._ddRebuild(false);
                        }
                    }
                })
                .catch(e => console.error(e))
        ]);
    },

    setupSmartSearch: function() {
        const self = window.AccountsReceivableAgingModule;

        function renderSugg(inputEl, suggestEl, data, field1, field2, onSelect) {
            inputEl.oninput = () => {
                const q = inputEl.value.toLowerCase();
                suggestEl.innerHTML = '';
                if (!q) { suggestEl.style.display = 'none'; return; }
                const matches = data.filter(d => 
                    (d[field1] && String(d[field1]).toLowerCase().includes(q)) || 
                    (d[field2] && String(d[field2]).toLowerCase().includes(q))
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

        const vc = document.getElementById('ara_customer_code');
        const vcs = document.getElementById('ara_customer_suggest_code');
        const vn = document.getElementById('ara_customer_name');
        const vns = document.getElementById('ara_customer_suggest_name');

        function setcustomer(m) {
            vc.value = m.code;
            vc.setAttribute('data-id', m.id);
            vn.value = m.name;
        }

        renderSugg(vc, vcs, self.customerData, 'code', 'name', setcustomer);
        renderSugg(vn, vns, self.customerData, 'name', 'code', setcustomer);
    },

    fetchReport: async function() {
        const self = window.AccountsReceivableAgingModule;
        
        let url = `api/accounts_receivable_aging.php?action=get_aging_data`;
        
        if (document.getElementById('ara_select_customer').checked) {
            const customerId = document.getElementById('ara_customer_code').getAttribute('data-id');
            if (!customerId) {
                alert("Please select a valid customer.");
                return;
            }
            url += `&customer_id=${customerId}`;
        }
        
        if (document.getElementById('ara_use_employee').checked) {
            const empId = document.getElementById('ara_employee_id').value;
            if (!empId) {
                alert("Please select an employee.");
                return;
            }
            url += `&employee_id=${empId}`;
        }
        
        const gapMode = document.querySelector('input[name="ara_gap_mode"]:checked').value;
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
        const self = window.AccountsReceivableAgingModule;
        const tbody = document.getElementById('ara_tbody');
        tbody.innerHTML = '';
        
        let tGap1=0, tGap2=0, tGap3=0, tGap4=0, tBal=0;

        const formatDate = (dStr) => {
            if (!dStr) return '';
            const d = new Date(dStr);
            if (isNaN(d.getTime())) return dStr;
            return d.toLocaleDateString('en-GB').replace(/\//g, '-');
        };

        const grpChk = document.getElementById('ara_chk_group');
        const toggleBtn = document.getElementById('ara_btn_toggle_all');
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
            tr.tabIndex = 0;
            
            tr.onclick = () => {
                self.selectedIndex = idx;
                self.updateGridSelection();
            };

            tr.innerHTML = `
                <td style="width: 25px; text-align:center;"></td>
                <td style="width: 75px;">${row.account_code || row.customer_code || ''}</td>
                <td title="${row.customer_name || ''}">${row.customer_name || ''}</td>
                <td style="width: 60px; text-align: center;">${row.invoice_no || ''}</td>
                <td style="width: 75px; text-align: center;">${formatDate(row.invoice_date)}</td>
                <td style="width: 45px; text-align: center;">${row.days}</td>
                <td style="width: 90px; text-align: right;">${self.formatAmt(row.invoice_amount)}</td>
                <td style="width: 80px; text-align: right;">${row.gap1 > 0 ? self.formatAmt(row.gap1) : ''}</td>
                <td style="width: 80px; text-align: right;">${row.gap2 > 0 ? self.formatAmt(row.gap2) : ''}</td>
                <td style="width: 80px; text-align: right;">${row.gap3 > 0 ? self.formatAmt(row.gap3) : ''}</td>
                <td style="width: 90px; text-align: right;">${row.gap4 > 0 ? self.formatAmt(row.gap4) : ''}</td>
                <td style="width: 95px; text-align: right;">${self.formatAmt(row.balance_amt)}</td>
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

        if (typeof window.renderGroupedAgingTable === 'function') {
            window.renderGroupedAgingTable({
                tbody,
                data: self.reportData,
                isGrouped: !!(grpChk && grpChk.checked),
                allExpanded: !!self.allGroupsExpanded,
                codeField: 'account_code',
                nameField: 'customer_name',
                buildRowFn: buildRow
            });
        } else {
            self.reportData.forEach((row, idx) => tbody.appendChild(buildRow(row, idx)));
        }

        document.getElementById('ara_tot_gap1').innerText = self.formatAmt(tGap1);
        document.getElementById('ara_tot_gap2').innerText = self.formatAmt(tGap2);
        document.getElementById('ara_tot_gap3').innerText = self.formatAmt(tGap3);
        document.getElementById('ara_tot_gap4').innerText = self.formatAmt(tGap4);
        document.getElementById('ara_tot_bal').innerText = self.formatAmt(tBal);
    },

    updateGridSelection: function() {
        const self = window.AccountsReceivableAgingModule;
        const tbody = document.getElementById('ara_tbody');
        const rows = Array.from(tbody.querySelectorAll('tr:not(.group-header-row)'));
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

    handleKeydown: function(e) {
        const self = window.AccountsReceivableAgingModule;
        if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
        const active = document.activeElement;
        if (active && (['INPUT', 'TEXTAREA', 'SELECT'].includes(active.tagName) || active.closest('.ara-dd.open'))) return;
        if (document.querySelector('#ara_root .ara-dd.open')) return;
        const tbody = document.getElementById('ara_tbody');
        const rows = tbody ? Array.from(tbody.querySelectorAll('tr:not(.group-header-row)')) : [];
        if (!rows.length) return;

        e.preventDefault();
        e.stopImmediatePropagation();
        if (e.key === 'ArrowDown') {
            self.selectedIndex = self.selectedIndex < 0 ? 0 : Math.min(self.selectedIndex + 1, rows.length - 1);
            self.updateGridSelection();
            rows[self.selectedIndex]?.scrollIntoView({ block: 'nearest' });
        } else if (e.key === 'ArrowUp') {
            if (self.selectedIndex > 0) {
                self.selectedIndex -= 1;
                self.updateGridSelection();
                rows[self.selectedIndex]?.scrollIntoView({ block: 'nearest' });
            }
        }
    },

    scrollToSelection: function() {
        const self = window.AccountsReceivableAgingModule;
        const tbody = document.getElementById('ara_tbody');
        if (self.selectedIndex >= 0 && self.selectedIndex < tbody.children.length) {
            tbody.children[self.selectedIndex].scrollIntoView({block: 'nearest'});
        }
    },

    printReport: async function() {
        const self = window.AccountsReceivableAgingModule;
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

        const gapType = document.querySelector('input[name="ara_gap_mode"]:checked').value;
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
            <html>
            <head>
                <title>Accounts Receivable Aging</title>
                <style>
                    body { font-family: Arial, sans-serif; font-size: 11px; margin: 20px; }
                    .hdr { display: flex; align-items: center; justify-content: space-between; margin-bottom: 10px; padding-bottom: 5px; border-bottom: 2px solid #000; }
                    .hdr-left { width: 100px; text-align: left; }
                    .hdr-center { flex: 1; text-align: center; }
                    .hdr-right { width: 100px; text-align: right; }
                    .hdr h1 { margin: 0; font-size: 16px; }
                    .hdr h2 { margin: 4px 0 0; font-size: 13px; color: #555; }
                    @page { size: landscape; margin: 10mm; }
                    table { width: 100%; border-collapse: collapse; margin-top: 10px; }
                    th, td { border: 1px solid #000; padding: 4px; text-align: center; white-space: nowrap; }
                    th { background-color: #f0f0f0; }
                    .text-left { text-align: left; }
                    .text-right { text-align: right; }
                    .tot-row { font-weight: bold; background-color: #f9f9f9; }
                </style>
            </head>
            <body>
                <div class="hdr">
                    <div class="hdr-left">${logoImg}</div>
                    <div class="hdr-center">
                        <h1>${companyName}</h1>
                        ${contactLine}
                        <h2>Accounts Receivable Aging</h2>
                    </div>
                    <div class="hdr-right"></div>
                </div>
                
                <table>
                    <thead>
                        <tr>
                            <th>Account Code</th>
                            <th class="text-left">customer</th>
                            <th>Invoice No.</th>
                            <th>Date</th>
                            <th>Days</th>
                            <th class="text-right">Invoice Amount</th>
                            <th class="text-right">${gap1Header}</th>
                            <th class="text-right">${gap2Header}</th>
                            <th class="text-right">${gap3Header}</th>
                            <th class="text-right">${gap4Header}</th>
                            <th class="text-right">Balance Amount</th>
                        </tr>
                    </thead>
                    <tbody>
        `;

        let tGap1=0, tGap2=0, tGap3=0, tGap4=0, tBal=0;

        self.reportData.forEach(row => {
            html += `
                <tr>
                    <td>${row.account_code || row.customer_code || ''}</td>
                    <td class="text-left">${row.customer_name || ''}</td>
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

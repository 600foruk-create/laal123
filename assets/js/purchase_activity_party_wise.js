window.PurchaseActivityPartyWiseModule = {
    allVendors: [],
    mainData: [],
    selectedIndex: -1,
    _outsideClickBound: false,

    getLocalDateStr: function() {
        const d = new Date();
        return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    },

    formatNumber: function(val) {
        const num = parseFloat(val) || 0;
        return num.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    },

    escapeHtml: function(str) {
        return String(str == null ? '' : str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;');
    },

    init: function() {
        const self = window.PurchaseActivityPartyWiseModule;
        const session = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
        const companyId = session.company_id || 1;

        self.selectedIndex = -1;
        self.mainData = [];
        document.getElementById('papw_tbody').innerHTML = '';

        // Checkbox bindings
        document.getElementById('papw_use_vendor_type').addEventListener('change', function() {
            self.setDropdownDisabled('papw_dd_vendor_type', !this.checked);
        });
        document.getElementById('papw_use_employee').addEventListener('change', function() {
            self.setDropdownDisabled('papw_dd_employee', !this.checked);
        });
        document.getElementById('papw_use_vendor').addEventListener('change', function() {
            const codeEl = document.getElementById('papw_vendor_code');
            const nameEl = document.getElementById('papw_vendor_name');
            codeEl.disabled = !this.checked;
            nameEl.disabled = !this.checked;
            if (!this.checked) {
                codeEl.value = '';
                nameEl.value = '';
                delete codeEl.dataset.id;
                document.getElementById('papw_vendor_id').value = '';
                document.getElementById('papw_vendor_suggest').style.display = 'none';
            }
        });
        document.getElementById('papw_use_date').addEventListener('change', function() {
            document.getElementById('papw_date_from').disabled = !this.checked;
            document.getElementById('papw_date_to').disabled = !this.checked;
        });

        // Default local dates
        const today = self.getLocalDateStr();
        document.getElementById('papw_date_from').value = today;
        document.getElementById('papw_date_to').value = today;

        // Init custom dropdowns & load data
        self.initCustomDropdowns();
        self.loadDropdowns(companyId);
        self.setupSmartSearch();

        // Delegated row click
        document.getElementById('papw_tbody').addEventListener('click', function(e) {
            const tr = e.target.closest('tr[data-idx]');
            if (tr) self.selectRow(parseInt(tr.dataset.idx, 10));
        });

        // Action buttons
        document.getElementById('papw_display').addEventListener('click', () => self.fetchData());
        document.getElementById('papw_excel').addEventListener('click', () => self.exportExcel());
        document.getElementById('papw_print').addEventListener('click', () => self.printReport());

        document.removeEventListener('keydown', self.handleKeyDown);
        document.addEventListener('keydown', self.handleKeyDown);
    },

    initCustomDropdowns: function() {
        const self = window.PurchaseActivityPartyWiseModule;
        const root = document.getElementById('papw_root');
        if (!root) return;

        root.querySelectorAll('.papw-dd').forEach(dd => {
            const trigger = dd.querySelector('.papw-dd-trigger');
            const search = dd.querySelector('.papw-dd-search');

            trigger.addEventListener('click', (e) => {
                e.stopPropagation();
                if (dd.classList.contains('disabled')) return;
                const wasOpen = dd.classList.contains('open');
                root.querySelectorAll('.papw-dd.open').forEach(o => o.classList.remove('open'));
                if (!wasOpen) {
                    dd.classList.add('open');
                    if (search) {
                        search.value = '';
                        dd.querySelectorAll('.papw-dd-opt').forEach(opt => opt.style.display = '');
                        setTimeout(() => search.focus(), 10);
                    }
                }
            });

            if (search) {
                search.addEventListener('input', () => {
                    const q = search.value.trim().toLowerCase();
                    dd.querySelectorAll('.papw-dd-opt').forEach(opt => {
                        opt.style.display = opt.textContent.toLowerCase().includes(q) ? '' : 'none';
                    });
                });
                search.addEventListener('click', (e) => e.stopPropagation());
            }

            dd.querySelector('.papw-dd-list').addEventListener('click', (e) => {
                const opt = e.target.closest('.papw-dd-opt');
                if (!opt) return;
                dd.dataset.value = opt.dataset.value || '';
                trigger.textContent = opt.textContent;
                dd.querySelectorAll('.papw-dd-opt').forEach(o => o.classList.remove('active'));
                opt.classList.add('active');
                dd.classList.remove('open');
            });
        });

        if (!self._outsideClickBound) {
            self._outsideClickBound = true;
            document.addEventListener('click', (e) => {
                if (!e.target.closest('#papw_root .papw-dd')) {
                    document.querySelectorAll('#papw_root .papw-dd.open').forEach(o => o.classList.remove('open'));
                }
            });
        }
    },

    setDropdownOptions: function(ddId, options, defaultVal, defaultLabel) {
        const self = window.PurchaseActivityPartyWiseModule;
        const dd = document.getElementById(ddId);
        if (!dd) return;
        const list = dd.querySelector('.papw-dd-list');
        const trigger = dd.querySelector('.papw-dd-trigger');

        let html = `<div class="papw-dd-opt active" data-value="${self.escapeHtml(defaultVal)}">${self.escapeHtml(defaultLabel)}</div>`;
        (options || []).forEach(o => {
            html += `<div class="papw-dd-opt" data-value="${self.escapeHtml(o.value)}">${self.escapeHtml(o.label)}</div>`;
        });
        list.innerHTML = html;
        dd.dataset.value = defaultVal;
        trigger.textContent = defaultLabel;
    },

    setDropdownDisabled: function(ddId, isDisabled) {
        const dd = document.getElementById(ddId);
        if (!dd) return;
        const trigger = dd.querySelector('.papw-dd-trigger');
        dd.classList.toggle('disabled', isDisabled);
        if (trigger) trigger.disabled = isDisabled;
        if (isDisabled) dd.classList.remove('open');
    },

    loadDropdowns: async function(companyId) {
        const self = window.PurchaseActivityPartyWiseModule;
        try {
            const [catRes, empRes, venRes] = await Promise.all([
                fetch(`api/party_purchase_summary.php?action=get_vendor_categories&company_id=${companyId}`).then(r => r.json()).catch(() => []),
                fetch(`api/maintain.php?action=get_employees&company_id=${companyId}`).then(r => r.json()).catch(() => []),
                fetch(`api/maintain.php?action=get_vendors&company_id=${companyId}`).then(r => r.json()).catch(() => [])
            ]);

            if (Array.isArray(catRes)) {
                self.setDropdownOptions(
                    'papw_dd_vendor_type',
                    catRes.map(c => ({ value: c.id, label: c.name })),
                    'all',
                    'All'
                );
            }
            if (Array.isArray(empRes)) {
                self.setDropdownOptions(
                    'papw_dd_employee',
                    empRes.map(e => ({ value: e.id, label: e.name })),
                    '',
                    'Select Employee...'
                );
            }
            if (Array.isArray(venRes)) {
                self.allVendors = venRes;
            }
        } catch (e) {
            console.error('Error loading dropdowns:', e);
        }
    },

    setupSmartSearch: function() {
        const self = window.PurchaseActivityPartyWiseModule;
        const codeInput = document.getElementById('papw_vendor_code');
        const nameInput = document.getElementById('papw_vendor_name');
        const suggest = document.getElementById('papw_vendor_suggest');
        const hiddenInput = document.getElementById('papw_vendor_id');

        if (!codeInput || !nameInput || !suggest || !hiddenInput) return;

        let suggestIndex = -1;

        const handleSearch = (val) => {
            if (!val) { suggest.style.display = 'none'; return; }
            const q = val.toLowerCase();
            const filtered = (self.allVendors || []).filter(item => {
                const code = String(item.account_code || item.code || item.item_code || '').toLowerCase();
                const name = String(item.account_name || item.name || item.description || item.item_name || '').toLowerCase();
                return code.includes(q) || name.includes(q);
            }).slice(0, 20);

            if (filtered.length > 0) {
                suggestIndex = -1;
                suggest.innerHTML = filtered.map(item => {
                    const id = item.id || item.coa_list_id || item.coa_id;
                    const code = item.account_code || item.code || item.item_code || '';
                    const name = item.account_name || item.name || item.description || item.item_name || '';
                    return `
                    <div class="papw-suggest-item"
                         data-id="${self.escapeHtml(id)}"
                         data-code="${self.escapeHtml(code)}"
                         data-name="${self.escapeHtml(name)}"
                         style="padding: 5px 8px; cursor: pointer; font-size: 12px; border-bottom: 1px solid #f1f5f9; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; color: #1e293b; background: #fff;">
                         <b>${self.escapeHtml(code)}</b> &nbsp; ${self.escapeHtml(name)}
                    </div>`;
                }).join('');
                suggest.style.display = 'block';
            } else {
                suggest.style.display = 'none';
            }
        };

        suggest.addEventListener('click', (e) => {
            const item = e.target.closest('.papw-suggest-item');
            if (!item) return;
            self.selectSuggestion(item.dataset.id, item.dataset.code, item.dataset.name);
        });

        const onInput = (e) => {
            hiddenInput.value = '';
            delete codeInput.dataset.id;
            handleSearch(e.target.value.trim());
        };

        const updateHighlight = (items) => {
            items.forEach((item, idx) => {
                if (idx === suggestIndex) {
                    item.classList.add('active');
                    item.style.background = 'var(--theme-primary, #0f4c5c)';
                    item.style.color = '#fff';
                    item.scrollIntoView({ block: 'nearest' });
                } else {
                    item.classList.remove('active');
                    item.style.background = '#fff';
                    item.style.color = '#1e293b';
                }
            });
        };

        const onKeydown = (e) => {
            const items = suggest.querySelectorAll('.papw-suggest-item');
            if (suggest.style.display === 'block' && items.length > 0) {
                if (e.key === 'ArrowDown') {
                    e.preventDefault();
                    suggestIndex = Math.min(suggestIndex + 1, items.length - 1);
                    updateHighlight(items);
                } else if (e.key === 'ArrowUp') {
                    e.preventDefault();
                    suggestIndex = Math.max(suggestIndex - 1, 0);
                    updateHighlight(items);
                } else if (e.key === 'Enter' && suggestIndex > -1) {
                    e.preventDefault();
                    items[suggestIndex].click();
                } else if (e.key === 'Escape') {
                    suggest.style.display = 'none';
                }
            }
        };

        codeInput.addEventListener('input', onInput);
        nameInput.addEventListener('input', onInput);
        codeInput.addEventListener('keydown', onKeydown);
        nameInput.addEventListener('keydown', onKeydown);
        codeInput.addEventListener('focus', function() { this.select(); });
        nameInput.addEventListener('focus', function() { this.select(); });

        document.addEventListener('click', (e) => {
            if (!nameInput.contains(e.target) && !codeInput.contains(e.target) && !suggest.contains(e.target)) {
                suggest.style.display = 'none';
            }
        });
    },

    selectSuggestion: function(id, code, name) {
        document.getElementById('papw_vendor_id').value = id;
        document.getElementById('papw_vendor_code').dataset.id = id;
        document.getElementById('papw_vendor_code').value = code;
        document.getElementById('papw_vendor_name').value = name;
        document.getElementById('papw_vendor_suggest').style.display = 'none';
    },

    fetchData: async function() {
        const self = window.PurchaseActivityPartyWiseModule;
        const session = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
        const companyId = session.company_id || 1;

        let url = `api/purchase_activity_party_wise.php?action=get_report_data&company_id=${encodeURIComponent(companyId)}`;

        if (document.getElementById('papw_use_vendor_type').checked) {
            const vt = document.getElementById('papw_dd_vendor_type').dataset.value || 'all';
            url += `&vendor_type_id=${encodeURIComponent(vt)}`;
        }
        if (document.getElementById('papw_use_vendor').checked) {
            const vId = document.getElementById('papw_vendor_id').value || document.getElementById('papw_vendor_code').dataset.id || '';
            if (vId) url += `&vendor_id=${encodeURIComponent(vId)}`;
        }
        if (document.getElementById('papw_use_employee').checked) {
            const empId = document.getElementById('papw_dd_employee').dataset.value || '';
            if (empId) url += `&employee_id=${encodeURIComponent(empId)}`;
        }
        if (document.getElementById('papw_use_date').checked) {
            url += `&date_from=${encodeURIComponent(document.getElementById('papw_date_from').value)}`;
            url += `&date_to=${encodeURIComponent(document.getElementById('papw_date_to').value)}`;
        }

        try {
            const res = await fetch(url);
            if (res.ok) {
                const data = await res.json();
                if (data && data.error) {
                    console.error('API Error:', data.error);
                    alert('Backend Error: ' + data.error);
                    self.mainData = [];
                } else {
                    self.mainData = Array.isArray(data) ? data : [];
                }
                self.selectedIndex = -1;
                self.renderMainGrid();
            }
        } catch (e) {
            console.error('Fetch Error:', e);
        }
    },

    renderMainGrid: function() {
        const self = window.PurchaseActivityPartyWiseModule;
        const tbody = document.getElementById('papw_tbody');

        let totPur = 0, totPaid = 0, totRet = 0, totWht = 0, totFlood = 0, totSales = 0, totAdv = 0, totDisc = 0, totRealized = 0, totBal = 0;

        if (self.mainData.length === 0) {
            tbody.innerHTML = `<tr><td colspan="13" style="text-align:center; padding:18px; color:#64748b;">No records found</td></tr>`;
        } else {
            const rowsHtml = self.mainData.map((row, idx) => {
                const pur = parseFloat(row.total_purchase) || 0;
                const paid = parseFloat(row.amt_paid) || 0;
                const ret = parseFloat(row.pur_returns) || 0;
                const wht = parseFloat(row.wh_tax) || 0;
                const flood = parseFloat(row.flood_tax) || 0;
                const sales = parseFloat(row.sales_tax) || 0;
                const adv = parseFloat(row.adv_adj) || 0;
                const disc = parseFloat(row.discount) || 0;
                const realized = parseFloat(row.total_realized) || 0;
                const bal = parseFloat(row.balance_amt) || 0;

                totPur += pur;
                totPaid += paid;
                totRet += ret;
                totWht += wht;
                totFlood += flood;
                totSales += sales;
                totAdv += adv;
                totDisc += disc;
                totRealized += realized;
                totBal += bal;

                return `<tr data-idx="${idx}">
                    <td style="text-align: center;"><span class="papw-row-pointer"></span></td>
                    <td style="text-align: left;" title="${self.escapeHtml(row.vendor_name)}">${self.escapeHtml(row.vendor_name)}</td>
                    <td style="text-align: left;" title="${self.escapeHtml(row.employee_name)}">${self.escapeHtml(row.employee_name)}</td>
                    <td style="text-align: right;">${self.formatNumber(pur)}</td>
                    <td style="text-align: right;">${self.formatNumber(paid)}</td>
                    <td style="text-align: right;">${self.formatNumber(ret)}</td>
                    <td style="text-align: right;">${self.formatNumber(wht)}</td>
                    <td style="text-align: right;">${self.formatNumber(flood)}</td>
                    <td style="text-align: right;">${self.formatNumber(sales)}</td>
                    <td style="text-align: right;">${self.formatNumber(adv)}</td>
                    <td style="text-align: right;">${self.formatNumber(disc)}</td>
                    <td style="text-align: right;">${self.formatNumber(realized)}</td>
                    <td style="text-align: right; font-weight:600;">${self.formatNumber(bal)}</td>
                </tr>`;
            });
            tbody.innerHTML = rowsHtml.join('');
        }

        document.getElementById('papw_tot_pur').textContent = self.formatNumber(totPur);
        document.getElementById('papw_tot_paid').textContent = self.formatNumber(totPaid);
        document.getElementById('papw_tot_ret').textContent = self.formatNumber(totRet);
        document.getElementById('papw_tot_wht').textContent = self.formatNumber(totWht);
        document.getElementById('papw_tot_flood').textContent = self.formatNumber(totFlood);
        document.getElementById('papw_tot_sales').textContent = self.formatNumber(totSales);
        document.getElementById('papw_tot_adv').textContent = self.formatNumber(totAdv);
        document.getElementById('papw_tot_disc').textContent = self.formatNumber(totDisc);
        document.getElementById('papw_tot_realized').textContent = self.formatNumber(totRealized);
        document.getElementById('papw_tot_bal').textContent = self.formatNumber(totBal);

        self.updateRowHighlight();
    },

    selectRow: function(idx) {
        this.selectedIndex = idx;
        this.updateRowHighlight(true);
    },

    updateRowHighlight: function(scrollIntoView = false) {
        const tbody = document.getElementById('papw_tbody');
        if (!tbody) return;
        const rows = tbody.querySelectorAll('tr[data-idx]');
        rows.forEach((r, idx) => {
            if (idx === this.selectedIndex) {
                r.classList.add('selected');
                if (scrollIntoView) r.scrollIntoView({ block: 'nearest' });
            } else {
                r.classList.remove('selected');
            }
        });
    },

    handleKeyDown: function(e) {
        const self = window.PurchaseActivityPartyWiseModule;
        const root = document.getElementById('papw_root');
        if (!root || !root.offsetParent || self.mainData.length === 0) return;

        if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT' || e.target.tagName === 'TEXTAREA') return;

        const maxIdx = self.mainData.length - 1;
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
        self.selectedIndex = nextIdx;
        self.updateRowHighlight(true);
    },

    exportExcel: function() {
        const self = window.PurchaseActivityPartyWiseModule;
        if (!self.mainData || self.mainData.length === 0) {
            alert('No data to export.');
            return;
        }

        const headers = [
            'Vendor', 'Employee', 'Total Purchase', 'Amt. Paid', 'Pur. Return',
            'W.H.Tax', 'Flood Tax', 'Sales Tax', 'Adv. Adj.', 'Discount', 'Total Realized', 'Balance'
        ];
        const csvEsc = (v) => `"${String(v == null ? '' : v).replace(/"/g, '""')}"`;

        const lines = [headers.map(csvEsc).join(',')];
        self.mainData.forEach(r => {
            lines.push([
                r.vendor_name || '',
                r.employee_name || '',
                (parseFloat(r.total_purchase) || 0).toFixed(2),
                (parseFloat(r.amt_paid) || 0).toFixed(2),
                (parseFloat(r.pur_returns) || 0).toFixed(2),
                (parseFloat(r.wh_tax) || 0).toFixed(2),
                (parseFloat(r.flood_tax) || 0).toFixed(2),
                (parseFloat(r.sales_tax) || 0).toFixed(2),
                (parseFloat(r.adv_adj) || 0).toFixed(2),
                (parseFloat(r.discount) || 0).toFixed(2),
                (parseFloat(r.total_realized) || 0).toFixed(2),
                (parseFloat(r.balance_amt) || 0).toFixed(2)
            ].map(csvEsc).join(','));
        });

        lines.push([
            'Totals', '',
            document.getElementById('papw_tot_pur').textContent.replace(/,/g, ''),
            document.getElementById('papw_tot_paid').textContent.replace(/,/g, ''),
            document.getElementById('papw_tot_ret').textContent.replace(/,/g, ''),
            document.getElementById('papw_tot_wht').textContent.replace(/,/g, ''),
            document.getElementById('papw_tot_flood').textContent.replace(/,/g, ''),
            document.getElementById('papw_tot_sales').textContent.replace(/,/g, ''),
            document.getElementById('papw_tot_adv').textContent.replace(/,/g, ''),
            document.getElementById('papw_tot_disc').textContent.replace(/,/g, ''),
            document.getElementById('papw_tot_realized').textContent.replace(/,/g, ''),
            document.getElementById('papw_tot_bal').textContent.replace(/,/g, '')
        ].map(csvEsc).join(','));

        const blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `Purchase_Activity_Party_Wise_${self.getLocalDateStr()}.csv`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    },

    printReport: async function() {
        const self = window.PurchaseActivityPartyWiseModule;
        if (!self.mainData || self.mainData.length === 0) {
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
        } catch (e) { console.error('Could not fetch company info for print:', e); }

        const companyName = companyInfo.name || session.company_name || 'SOFTIFYX TECHNOLOGIES';
        const actualLogo = (typeof window.getCompanyLogo === 'function')
            ? window.getCompanyLogo()
            : ((typeof logoData !== 'undefined' && logoData) ? logoData : 'assets/logos/logo.png');
        const baseUrl = window.location.origin + window.location.pathname.replace(/[^/]*$/, '');

        const filterParts = [];
        if (document.getElementById('papw_use_vendor_type').checked) {
            filterParts.push(`Vendor Type: ${document.querySelector('#papw_dd_vendor_type .papw-dd-trigger').textContent}`);
        }
        if (document.getElementById('papw_use_vendor').checked) {
            filterParts.push(`Vendor: ${document.getElementById('papw_vendor_name').value}`);
        }
        if (document.getElementById('papw_use_employee').checked) {
            filterParts.push(`Employee: ${document.querySelector('#papw_dd_employee .papw-dd-trigger').textContent}`);
        }
        if (document.getElementById('papw_use_date').checked) {
            filterParts.push(`Period: ${document.getElementById('papw_date_from').value} To ${document.getElementById('papw_date_to').value}`);
        }
        const filtersHtml = filterParts.join(' | ');

        const rowsHtml = self.mainData.map(r => `
            <tr>
                <td>${self.escapeHtml(r.vendor_name)}</td>
                <td>${self.escapeHtml(r.employee_name)}</td>
                <td style="text-align:right;">${self.formatNumber(r.total_purchase)}</td>
                <td style="text-align:right;">${self.formatNumber(r.amt_paid)}</td>
                <td style="text-align:right;">${self.formatNumber(r.pur_returns)}</td>
                <td style="text-align:right;">${self.formatNumber(r.wh_tax)}</td>
                <td style="text-align:right;">${self.formatNumber(r.flood_tax)}</td>
                <td style="text-align:right;">${self.formatNumber(r.sales_tax)}</td>
                <td style="text-align:right;">${self.formatNumber(r.adv_adj)}</td>
                <td style="text-align:right;">${self.formatNumber(r.discount)}</td>
                <td style="text-align:right;">${self.formatNumber(r.total_realized)}</td>
                <td style="text-align:right; font-weight:bold;">${self.formatNumber(r.balance_amt)}</td>
            </tr>
        `).join('');

        const printContent = `<!DOCTYPE html>
        <html>
        <head>
            <title>Purchase Activity Report - Party Wise</title>
            <base href="${baseUrl}">
            <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/5.15.4/css/all.min.css">
            <style>
                @page { margin: 0; size: A4 landscape; }
                body { font-family: 'Segoe UI', Arial, sans-serif; font-size: 9px; color: #000; margin: 8mm; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
                .header-area { display: flex; justify-content: space-between; border-bottom: 2px solid ${themeColor}; padding-bottom: 8px; margin-bottom: 10px; }
                .logo-box { width: 70px; height: 70px; display: flex; align-items: center; justify-content: center; }
                .logo-box img { max-width: 100%; max-height: 100%; object-fit: contain; }
                .company-info { flex: 1; padding-left: 14px; display: flex; flex-direction: column; justify-content: center; }
                .company-name { color: ${themeColor}; font-size: 17px; font-weight: bold; margin: 0 0 5px 0; text-transform: uppercase; }
                .company-contacts { font-size: 9px; line-height: 1.5; }
                .company-contacts i { color: ${themeColor}; width: 12px; text-align: center; margin-right: 3px; }
                .invoice-badge-area { text-align: right; min-width: 180px; display: flex; flex-direction: column; align-items: flex-end; justify-content: center; }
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
                    <div class="invoice-title">Purchase Activity Report - Party Wise</div>
                </div>
            </div>
            ${filtersHtml ? `<div style="margin-bottom:8px; font-weight:bold; font-size:10px; color:#334155;">${self.escapeHtml(filtersHtml)}</div>` : ''}
            <table>
                <thead>
                    <tr>
                        <th style="text-align:left;">Vendor</th>
                        <th style="text-align:left;">Employee</th>
                        <th style="text-align:right;">Total Purchase</th>
                        <th style="text-align:right;">Amt. Paid</th>
                        <th style="text-align:right;">Pur. Return</th>
                        <th style="text-align:right;">W.H.Tax</th>
                        <th style="text-align:right;">Flood Tax</th>
                        <th style="text-align:right;">Sales Tax</th>
                        <th style="text-align:right;">Adv. Adj.</th>
                        <th style="text-align:right;">Discount</th>
                        <th style="text-align:right;">Total Realized</th>
                        <th style="text-align:right;">Balance</th>
                    </tr>
                </thead>
                <tbody>
                    ${rowsHtml}
                    <tr class="tot-row">
                        <td colspan="2" style="text-align:right; font-style:italic;">Totals Rs.</td>
                        <td style="text-align:right;">${document.getElementById('papw_tot_pur').textContent}</td>
                        <td style="text-align:right;">${document.getElementById('papw_tot_paid').textContent}</td>
                        <td style="text-align:right;">${document.getElementById('papw_tot_ret').textContent}</td>
                        <td style="text-align:right;">${document.getElementById('papw_tot_wht').textContent}</td>
                        <td style="text-align:right;">${document.getElementById('papw_tot_flood').textContent}</td>
                        <td style="text-align:right;">${document.getElementById('papw_tot_sales').textContent}</td>
                        <td style="text-align:right;">${document.getElementById('papw_tot_adv').textContent}</td>
                        <td style="text-align:right;">${document.getElementById('papw_tot_disc').textContent}</td>
                        <td style="text-align:right;">${document.getElementById('papw_tot_realized').textContent}</td>
                        <td style="text-align:right;">${document.getElementById('papw_tot_bal').textContent}</td>
                    </tr>
                </tbody>
            </table>
            <div style="display:flex; justify-content:space-between; color:#64748b; font-size:9px; margin-top:12px; font-style:italic;">
                <span>Printed by: ${self.escapeHtml(session.name || session.username || session.user_name || 'Admin')}</span>
                <span>Generated: ${new Date().toLocaleString()} | SoftifyX ERP</span>
            </div>
            <script>window.onload = function() { window.print(); window.close(); }</script>
        </body>
        </html>`;

        const printWindow = window.open('', '_blank');
        printWindow.document.write(printContent);
        printWindow.document.close();
    }
};

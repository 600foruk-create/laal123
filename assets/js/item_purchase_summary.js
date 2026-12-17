window.ItemPurchaseSummaryModule = {
    allVendors: [],
    reportData: [],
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
        const self = window.ItemPurchaseSummaryModule;
        const session = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
        const companyId = session.company_id || 1;

        self.selectedIndex = -1;
        self.reportData = [];
        document.getElementById('ips_tbody').innerHTML = '';

        // Default local dates
        const today = self.getLocalDateStr();
        document.getElementById('ips_date_from').value = today;
        document.getElementById('ips_date_to').value = today;

        // Checkbox bindings
        document.getElementById('ips_use_category').addEventListener('change', function() {
            self.setDropdownDisabled('ips_dd_category', !this.checked);
        });
        document.getElementById('ips_use_sub_category').addEventListener('change', function() {
            self.setDropdownDisabled('ips_dd_sub_category', !this.checked);
        });
        document.getElementById('ips_use_vendor_type').addEventListener('change', function() {
            self.setDropdownDisabled('ips_dd_vendor_type', !this.checked);
        });
        document.getElementById('ips_use_employee').addEventListener('change', function() {
            self.setDropdownDisabled('ips_dd_employee', !this.checked);
        });
        document.getElementById('ips_use_vendor').addEventListener('change', function() {
            const codeEl = document.getElementById('ips_vendor_code');
            const nameEl = document.getElementById('ips_vendor_name');
            codeEl.disabled = !this.checked;
            nameEl.disabled = !this.checked;
            if (!this.checked) {
                codeEl.value = '';
                nameEl.value = '';
                delete codeEl.dataset.id;
                document.getElementById('ips_vendor_id').value = '';
                document.getElementById('ips_vendor_suggest').style.display = 'none';
            }
        });
        document.getElementById('ips_use_date').addEventListener('change', function() {
            document.getElementById('ips_date_from').disabled = !this.checked;
            document.getElementById('ips_date_to').disabled = !this.checked;
        });

        self.initCustomDropdowns(companyId);
        self.loadLookups(companyId);
        self.setupSmartSearch();

        // Delegated row click
        document.getElementById('ips_tbody').addEventListener('click', function(e) {
            const tr = e.target.closest('tr[data-idx]');
            if (tr) {
                self.selectedIndex = parseInt(tr.dataset.idx, 10);
                self.updateGridSelection(true);
            }
        });

        document.getElementById('ips_display').addEventListener('click', () => self.fetchData());
        document.getElementById('ips_excel').addEventListener('click', () => self.exportExcel());
        document.getElementById('ips_print').addEventListener('click', () => self.printReport());
        document.querySelectorAll('input[name="ips_tax_filter"]').forEach(r => {
            r.addEventListener('change', () => self.fetchData());
        });

        document.removeEventListener('keydown', self.handleKeyDown);
        document.addEventListener('keydown', self.handleKeyDown);
    },

    initCustomDropdowns: function(companyId) {
        const self = window.ItemPurchaseSummaryModule;
        const root = document.getElementById('ips_root');
        if (!root) return;

        root.querySelectorAll('.ips-dd').forEach(dd => {
            const trigger = dd.querySelector('.ips-dd-trigger');
            const search = dd.querySelector('.ips-dd-search');

            trigger.addEventListener('click', (e) => {
                e.stopPropagation();
                if (dd.classList.contains('disabled')) return;
                const wasOpen = dd.classList.contains('open');
                root.querySelectorAll('.ips-dd.open').forEach(o => o.classList.remove('open'));
                if (!wasOpen) {
                    dd.classList.add('open');
                    if (search) {
                        search.value = '';
                        dd.querySelectorAll('.ips-dd-opt').forEach(opt => opt.style.display = '');
                        setTimeout(() => search.focus(), 10);
                    }
                }
            });

            if (search) {
                search.addEventListener('input', () => {
                    const q = search.value.trim().toLowerCase();
                    dd.querySelectorAll('.ips-dd-opt').forEach(opt => {
                        opt.style.display = opt.textContent.toLowerCase().includes(q) ? '' : 'none';
                    });
                });
                search.addEventListener('click', (e) => e.stopPropagation());
            }

            dd.querySelector('.ips-dd-list').addEventListener('click', (e) => {
                const opt = e.target.closest('.ips-dd-opt');
                if (!opt) return;
                const val = opt.dataset.value || '';
                dd.dataset.value = val;
                trigger.textContent = opt.textContent;
                dd.querySelectorAll('.ips-dd-opt').forEach(o => o.classList.remove('active'));
                opt.classList.add('active');
                dd.classList.remove('open');

                if (dd.id === 'ips_dd_category') {
                    self.loadSubCategories(val || 'all', companyId);
                }
            });
        });

        if (!self._outsideClickBound) {
            self._outsideClickBound = true;
            document.addEventListener('click', (e) => {
                if (!e.target.closest('#ips_root .ips-dd')) {
                    document.querySelectorAll('#ips_root .ips-dd.open').forEach(o => o.classList.remove('open'));
                }
            });
        }
    },

    setDropdownOptions: function(ddId, options, defaultVal, defaultLabel) {
        const self = window.ItemPurchaseSummaryModule;
        const dd = document.getElementById(ddId);
        if (!dd) return;
        const list = dd.querySelector('.ips-dd-list');
        const trigger = dd.querySelector('.ips-dd-trigger');

        let html = `<div class="ips-dd-opt active" data-value="${self.escapeHtml(defaultVal)}">${self.escapeHtml(defaultLabel)}</div>`;
        (options || []).forEach(o => {
            html += `<div class="ips-dd-opt" data-value="${self.escapeHtml(o.value)}">${self.escapeHtml(o.label)}</div>`;
        });
        list.innerHTML = html;
        dd.dataset.value = defaultVal;
        trigger.textContent = defaultLabel;
    },

    setDropdownDisabled: function(ddId, isDisabled) {
        const dd = document.getElementById(ddId);
        if (!dd) return;
        const trigger = dd.querySelector('.ips-dd-trigger');
        dd.classList.toggle('disabled', isDisabled);
        if (trigger) trigger.disabled = isDisabled;
        if (isDisabled) dd.classList.remove('open');
    },

    loadLookups: async function(companyId) {
        const self = window.ItemPurchaseSummaryModule;
        try {
            const [catRes, subRes, vtRes, empRes, venRes] = await Promise.all([
                fetch(`api/item_purchase_summary.php?action=get_item_categories&company_id=${companyId}`).then(r => r.json()).catch(() => []),
                fetch(`api/item_purchase_summary.php?action=get_item_sub_categories&company_id=${companyId}`).then(r => r.json()).catch(() => []),
                fetch(`api/item_purchase_summary.php?action=get_vendor_categories&company_id=${companyId}`).then(r => r.json()).catch(() => []),
                fetch(`api/maintain.php?action=get_employees&company_id=${companyId}`).then(r => r.json()).catch(() => []),
                fetch(`api/maintain.php?action=get_vendors&company_id=${companyId}`).then(r => r.json()).catch(() => [])
            ]);

            if (Array.isArray(catRes)) {
                self.setDropdownOptions('ips_dd_category', catRes.map(c => ({ value: c.id, label: c.name })), 'all', 'All');
            }
            if (Array.isArray(subRes)) {
                self.setDropdownOptions('ips_dd_sub_category', subRes.map(c => ({ value: c.id, label: c.name })), 'all', 'All');
            }
            if (Array.isArray(vtRes)) {
                self.setDropdownOptions('ips_dd_vendor_type', vtRes.map(t => ({ value: t.id, label: t.name })), 'all', 'All');
            }
            if (Array.isArray(empRes)) {
                self.setDropdownOptions('ips_dd_employee', empRes.map(e => ({ value: e.id, label: e.name })), '', 'Select Employee...');
            }
            if (Array.isArray(venRes)) {
                self.allVendors = venRes;
            }
        } catch (e) {
            console.error('Error loading lookups:', e);
        }
    },

    loadSubCategories: async function(mainId, companyId) {
        const self = window.ItemPurchaseSummaryModule;
        const cid = companyId || (JSON.parse(localStorage.getItem('softifyx_session') || '{}').company_id || 1);
        try {
            let url = `api/item_purchase_summary.php?action=get_item_sub_categories&company_id=${cid}`;
            if (mainId && mainId !== 'all') url += `&main_id=${encodeURIComponent(mainId)}`;
            const res = await fetch(url);
            if (res.ok) {
                const subCats = await res.json();
                if (Array.isArray(subCats)) {
                    self.setDropdownOptions('ips_dd_sub_category', subCats.map(c => ({ value: c.id, label: c.name })), 'all', 'All');
                }
            }
        } catch (e) {
            console.error('Error loading sub categories:', e);
        }
    },

    setupSmartSearch: function() {
        const self = window.ItemPurchaseSummaryModule;
        const codeInput = document.getElementById('ips_vendor_code');
        const nameInput = document.getElementById('ips_vendor_name');
        const suggest = document.getElementById('ips_vendor_suggest');
        const hiddenInput = document.getElementById('ips_vendor_id');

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
                    <div class="ips-suggest-item"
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
            const item = e.target.closest('.ips-suggest-item');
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
            const items = suggest.querySelectorAll('.ips-suggest-item');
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
        document.getElementById('ips_vendor_id').value = id;
        document.getElementById('ips_vendor_code').dataset.id = id;
        document.getElementById('ips_vendor_code').value = code;
        document.getElementById('ips_vendor_name').value = name;
        document.getElementById('ips_vendor_suggest').style.display = 'none';
    },

    fetchData: async function() {
        const self = window.ItemPurchaseSummaryModule;
        const session = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
        const companyId = session.company_id || 1;

        const taxRadio = document.querySelector('input[name="ips_tax_filter"]:checked');
        const taxFilter = taxRadio ? taxRadio.value : 'all';

        let url = `api/item_purchase_summary.php?action=get_report_data&company_id=${encodeURIComponent(companyId)}&tax_filter=${encodeURIComponent(taxFilter)}`;

        if (document.getElementById('ips_use_category').checked) {
            url += `&item_category_id=${encodeURIComponent(document.getElementById('ips_dd_category').dataset.value || 'all')}`;
        }
        if (document.getElementById('ips_use_sub_category').checked) {
            url += `&item_sub_category_id=${encodeURIComponent(document.getElementById('ips_dd_sub_category').dataset.value || 'all')}`;
        }
        if (document.getElementById('ips_use_vendor_type').checked) {
            url += `&vendor_type_id=${encodeURIComponent(document.getElementById('ips_dd_vendor_type').dataset.value || 'all')}`;
        }
        if (document.getElementById('ips_use_vendor').checked) {
            const vId = document.getElementById('ips_vendor_id').value || document.getElementById('ips_vendor_code').dataset.id || '';
            if (vId) url += `&vendor_id=${encodeURIComponent(vId)}`;
        }
        if (document.getElementById('ips_use_employee').checked) {
            const empId = document.getElementById('ips_dd_employee').dataset.value || '';
            if (empId) url += `&employee_id=${encodeURIComponent(empId)}`;
        }
        if (document.getElementById('ips_use_date').checked) {
            url += `&date_from=${encodeURIComponent(document.getElementById('ips_date_from').value)}`;
            url += `&date_to=${encodeURIComponent(document.getElementById('ips_date_to').value)}`;
        }

        try {
            const res = await fetch(url);
            if (!res.ok) throw new Error('Network response was not ok');
            const data = await res.json();
            if (data.error) throw new Error(data.error);

            self.reportData = Array.isArray(data) ? data : [];
            self.selectedIndex = -1;
            self.renderMainGrid();
        } catch (e) {
            console.error('Error fetching report data:', e);
            alert('Error fetching data: ' + e.message);
        }
    },

    renderMainGrid: function() {
        const self = window.ItemPurchaseSummaryModule;
        const tbody = document.getElementById('ips_tbody');

        let totalBags = 0, totalQty = 0, totalAmt = 0;

        if (self.reportData.length === 0) {
            tbody.innerHTML = `<tr><td colspan="10" style="text-align:center; padding:18px; color:#64748b;">No records found</td></tr>`;
        } else {
            const rowsHtml = self.reportData.map((row, idx) => {
                const hasBags = row.total_bags !== null && row.total_bags !== undefined && row.total_bags !== '';
                const bags = hasBags ? (parseFloat(row.total_bags) || 0) : null;
                const qty = parseFloat(row.total_quantity) || 0;
                const amt = parseFloat(row.total_amount) || 0;
                const minRate = parseFloat(row.min_rate) || 0;
                const maxRate = parseFloat(row.max_rate) || 0;
                const avgRate = parseFloat(row.avg_rate) || 0;

                if (hasBags) totalBags += bags;
                totalQty += qty;
                totalAmt += amt;

                return `<tr data-idx="${idx}">
                    <td style="text-align: center;"><span class="ips-row-pointer"></span></td>
                    <td style="text-align: left;">${self.escapeHtml(row.item_code)}</td>
                    <td style="text-align: left;" title="${self.escapeHtml(row.item_name)}">${self.escapeHtml(row.item_name)}</td>
                    <td style="text-align: right;">${hasBags ? self.formatNumber(bags) : '-'}</td>
                    <td style="text-align: right;">${self.formatNumber(qty)}</td>
                    <td style="text-align: center;">${self.escapeHtml(row.unit)}</td>
                    <td style="text-align: right; font-weight: 600;">${self.formatNumber(amt)}</td>
                    <td style="text-align: right;">${self.formatNumber(minRate)}</td>
                    <td style="text-align: right;">${self.formatNumber(maxRate)}</td>
                    <td style="text-align: right;">${self.formatNumber(avgRate)}</td>
                </tr>`;
            });
            tbody.innerHTML = rowsHtml.join('');
        }

        document.getElementById('ips_tot_bags').textContent = self.formatNumber(totalBags);
        document.getElementById('ips_tot_qty').textContent = self.formatNumber(totalQty);
        document.getElementById('ips_tot_amt').textContent = self.formatNumber(totalAmt);

        self.updateGridSelection(false);
    },

    updateGridSelection: function(scrollIntoView = false) {
        const self = window.ItemPurchaseSummaryModule;
        const tbody = document.getElementById('ips_tbody');
        if (!tbody) return;
        tbody.querySelectorAll('tr[data-idx]').forEach((row, idx) => {
            if (idx === self.selectedIndex) {
                row.classList.add('selected');
                if (scrollIntoView) row.scrollIntoView({ block: 'nearest' });
            } else {
                row.classList.remove('selected');
            }
        });
    },

    handleKeyDown: function(e) {
        const self = window.ItemPurchaseSummaryModule;
        const root = document.getElementById('ips_root');
        if (!root || !root.offsetParent || self.reportData.length === 0) return;

        if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT' || e.target.tagName === 'TEXTAREA') return;

        const maxIdx = self.reportData.length - 1;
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
        self.updateGridSelection(true);
    },

    exportExcel: function() {
        const self = window.ItemPurchaseSummaryModule;
        if (!self.reportData || self.reportData.length === 0) {
            alert('No data to export.');
            return;
        }

        const headers = ['Item Code', 'Item Name', 'Bags', 'Quantity', 'Unit', 'Amount', 'Minimum Rate', 'Maximum Rate', 'Average Rate'];
        const csvEsc = (v) => `"${String(v == null ? '' : v).replace(/"/g, '""')}"`;

        const lines = [headers.map(csvEsc).join(',')];
        self.reportData.forEach(r => {
            lines.push([
                r.item_code || '',
                r.item_name || '',
                (r.total_bags !== null && r.total_bags !== undefined && r.total_bags !== '') ? (parseFloat(r.total_bags) || 0).toFixed(2) : '-',
                (parseFloat(r.total_quantity) || 0).toFixed(2),
                r.unit || '',
                (parseFloat(r.total_amount) || 0).toFixed(2),
                (parseFloat(r.min_rate) || 0).toFixed(2),
                (parseFloat(r.max_rate) || 0).toFixed(2),
                (parseFloat(r.avg_rate) || 0).toFixed(2)
            ].map(csvEsc).join(','));
        });

        lines.push([
            '', 'Totals',
            document.getElementById('ips_tot_bags').textContent.replace(/,/g, ''),
            document.getElementById('ips_tot_qty').textContent.replace(/,/g, ''),
            '',
            document.getElementById('ips_tot_amt').textContent.replace(/,/g, ''),
            '', '', ''
        ].map(csvEsc).join(','));

        const blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `Item_Purchase_Summary_${self.getLocalDateStr()}.csv`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    },

    printReport: async function() {
        const self = window.ItemPurchaseSummaryModule;
        if (!self.reportData || self.reportData.length === 0) {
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

        const taxFilter = document.querySelector('input[name="ips_tax_filter"]:checked');
        const taxLabel = taxFilter ? taxFilter.parentElement.textContent.trim() : 'All Purchases';
        const filterParts = [`Type: ${taxLabel}`];

        if (document.getElementById('ips_use_category').checked) {
            filterParts.push(`Category: ${document.querySelector('#ips_dd_category .ips-dd-trigger').textContent}`);
        }
        if (document.getElementById('ips_use_sub_category').checked) {
            filterParts.push(`Sub Category: ${document.querySelector('#ips_dd_sub_category .ips-dd-trigger').textContent}`);
        }
        if (document.getElementById('ips_use_vendor_type').checked) {
            filterParts.push(`Vendor Type: ${document.querySelector('#ips_dd_vendor_type .ips-dd-trigger').textContent}`);
        }
        if (document.getElementById('ips_use_vendor').checked) {
            filterParts.push(`Vendor: ${document.getElementById('ips_vendor_name').value}`);
        }
        if (document.getElementById('ips_use_employee').checked) {
            filterParts.push(`Employee: ${document.querySelector('#ips_dd_employee .ips-dd-trigger').textContent}`);
        }
        if (document.getElementById('ips_use_date').checked) {
            filterParts.push(`Period: ${document.getElementById('ips_date_from').value} to ${document.getElementById('ips_date_to').value}`);
        }
        const filtersHtml = filterParts.join(' | ');

        const rowsHtml = self.reportData.map(r => `
            <tr>
                <td>${self.escapeHtml(r.item_code)}</td>
                <td>${self.escapeHtml(r.item_name)}</td>
                <td style="text-align:right;">${(r.total_bags !== null && r.total_bags !== undefined && r.total_bags !== '') ? self.formatNumber(r.total_bags) : '-'}</td>
                <td style="text-align:right;">${self.formatNumber(r.total_quantity)}</td>
                <td style="text-align:center;">${self.escapeHtml(r.unit)}</td>
                <td style="text-align:right; font-weight:bold;">${self.formatNumber(r.total_amount)}</td>
                <td style="text-align:right;">${self.formatNumber(r.min_rate)}</td>
                <td style="text-align:right;">${self.formatNumber(r.max_rate)}</td>
                <td style="text-align:right;">${self.formatNumber(r.avg_rate)}</td>
            </tr>
        `).join('');

        const printContent = `<!DOCTYPE html>
        <html>
        <head>
            <title>Item Purchase Summary</title>
            <base href="${baseUrl}">
            <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/5.15.4/css/all.min.css">
            <style>
                @page { margin: 0; size: A4 portrait; }
                body { font-family: 'Segoe UI', Arial, sans-serif; font-size: 9px; color: #000; margin: 8mm; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
                .header-area { display: flex; justify-content: space-between; border-bottom: 2px solid ${themeColor}; padding-bottom: 8px; margin-bottom: 10px; }
                .logo-box { width: 70px; height: 70px; display: flex; align-items: center; justify-content: center; }
                .logo-box img { max-width: 100%; max-height: 100%; object-fit: contain; }
                .company-info { flex: 1; padding-left: 14px; display: flex; flex-direction: column; justify-content: center; }
                .company-name { color: ${themeColor}; font-size: 17px; font-weight: bold; margin: 0 0 5px 0; text-transform: uppercase; }
                .company-contacts { font-size: 9px; line-height: 1.5; }
                .company-contacts i { color: ${themeColor}; width: 12px; text-align: center; margin-right: 3px; }
                .invoice-badge-area { text-align: right; min-width: 160px; display: flex; flex-direction: column; align-items: flex-end; justify-content: center; }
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
                    <div class="invoice-title">Item Purchase Summary</div>
                </div>
            </div>
            <div style="margin-bottom:8px; font-weight:bold; font-size:10px; color:#334155;">${self.escapeHtml(filtersHtml)}</div>
            <table>
                <thead>
                    <tr>
                        <th style="text-align:left;">Item Code</th>
                        <th style="text-align:left;">Item Name</th>
                        <th style="text-align:right;">Bags</th>
                        <th style="text-align:right;">Quantity</th>
                        <th style="text-align:center;">Unit</th>
                        <th style="text-align:right;">Amount</th>
                        <th style="text-align:right;">Min Rate</th>
                        <th style="text-align:right;">Max Rate</th>
                        <th style="text-align:right;">Avg Rate</th>
                    </tr>
                </thead>
                <tbody>
                    ${rowsHtml}
                    <tr class="tot-row">
                        <td colspan="2" style="text-align:right; font-style:italic;">Totals</td>
                        <td style="text-align:right;">${document.getElementById('ips_tot_bags').textContent}</td>
                        <td style="text-align:right;">${document.getElementById('ips_tot_qty').textContent}</td>
                        <td></td>
                        <td style="text-align:right;">${document.getElementById('ips_tot_amt').textContent}</td>
                        <td colspan="3"></td>
                    </tr>
                </tbody>
            </table>
            <div style="display:flex; justify-content:space-between; color:#64748b; font-size:9px; margin-top:12px; font-style:italic;">
                <span>Printed by: ${self.escapeHtml(session.name || session.username || 'User')}</span>
                <span>Generated: ${new Date().toLocaleString()} | SoftifyX ERP</span>
            </div>
            <script>window.onload = function() { window.print(); window.close(); }</script>
        </body>
        </html>`;

        const printWin = window.open('', '_blank');
        printWin.document.write(printContent);
        printWin.document.close();
        printWin.focus();
    }
};

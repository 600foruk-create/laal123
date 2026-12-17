window.PurchaseOrderTracker = {
    vendors: [],
    items: [],
    ordersList: [],
    masterData: [],
    selectedIndex: -1,
    recordsCount: 0,
    expandedOrders: {},
    allExpanded: false,
    ddState: null,

    escapeHtml: function(str) {
        return String(str ?? '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    },

    formatSafeDate: function(dStr) {
        if (!dStr) return '-';
        const s = String(dStr).trim();
        const m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
        if (m) return `${m[3]}/${m[2]}/${m[1]}`;
        const d = new Date(s);
        if (isNaN(d.getTime())) return '-';
        return d.toLocaleDateString('en-GB');
    },

    formatNum: function(num) {
        return parseFloat(num || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    },

    init: async function() {
        const self = window.PurchaseOrderTracker;
        const marker = document.getElementById('pot_master_tbody');
        if (marker && marker.dataset.potBound === '1') return;
        if (marker) marker.dataset.potBound = '1';

        self.initOrderDropdown();
        self.bindEvents();
        self.toggleFilters();
        await self.loadDropdownData();
        self.setupSuggest('pot_vendor_code', 'pot_vendor_name', 'pot_vendor_id', 'pot_vendor_suggest', () => self.vendors, 'code', 'name');
        self.setupSuggest('pot_item_code', 'pot_item_name', 'pot_item_id', 'pot_item_suggest', () => self.items, 'code', 'name');
    },

    initOrderDropdown: function() {
        const root = document.getElementById('pot_order_dd');
        if (!root) return;
        const trigger = root.querySelector('.pot-dd-trigger');
        const search = root.querySelector('.pot-dd-search');
        const list = root.querySelector('.pot-dd-list');
        const hidden = document.getElementById('pot_order_no');

        this.ddState = { root, trigger, search, list, hidden, items: [] };

        trigger.addEventListener('click', (e) => {
            e.stopPropagation();
            if (root.classList.contains('disabled')) return;
            const wasOpen = root.classList.contains('open');
            root.classList.toggle('open', !wasOpen);
            if (!wasOpen) {
                search.value = '';
                this.renderOrderDropdownList('');
                setTimeout(() => search.focus(), 10);
            }
        });

        trigger.addEventListener('keydown', (e) => {
            if (root.classList.contains('disabled')) return;
            if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowDown') {
                e.preventDefault();
                if (!root.classList.contains('open')) trigger.click();
            }
        });

        search.addEventListener('input', () => {
            this.renderOrderDropdownList(search.value);
        });

        search.addEventListener('keydown', (e) => {
            const visibleItems = Array.from(list.querySelectorAll('.pot-dd-item'));
            if (!visibleItems.length) return;
            let idx = visibleItems.findIndex(el => el.classList.contains('active'));
            if (e.key === 'ArrowDown') {
                e.preventDefault();
                idx = (idx + 1) % visibleItems.length;
                visibleItems.forEach((el, i) => el.classList.toggle('active', i === idx));
                visibleItems[idx].scrollIntoView({ block: 'nearest' });
            } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                idx = (idx - 1 + visibleItems.length) % visibleItems.length;
                visibleItems.forEach((el, i) => el.classList.toggle('active', i === idx));
                visibleItems[idx].scrollIntoView({ block: 'nearest' });
            } else if (e.key === 'Enter') {
                e.preventDefault();
                const target = visibleItems[idx >= 0 ? idx : 0];
                if (target) target.click();
            } else if (e.key === 'Escape') {
                root.classList.remove('open');
                trigger.focus();
            }
        });

        list.addEventListener('click', (e) => {
            const itemEl = e.target.closest('.pot-dd-item');
            if (!itemEl) return;
            hidden.value = itemEl.dataset.value || '';
            trigger.textContent = itemEl.dataset.label || 'ALL (All Orders / Items)';
            root.classList.remove('open');
            this.renderOrderDropdownList('');
        });

        if (!window._potDdGlobalClick) {
            window._potDdGlobalClick = true;
            document.addEventListener('click', (e) => {
                if (!e.target.closest('.pot-dd')) {
                    document.querySelectorAll('.pot-dd.open').forEach(dd => dd.classList.remove('open'));
                }
            });
        }
    },

    renderOrderDropdownList: function(query) {
        const st = this.ddState;
        if (!st) return;
        const q = (query || '').trim().toLowerCase();
        const curVal = st.hidden.value;
        const filtered = q ? st.items.filter(it => it.label.toLowerCase().includes(q)) : st.items;

        let html = `<div class="pot-dd-item${curVal === '' ? ' selected' : ''}" data-value="" data-label="ALL (All Orders / Items)">ALL (All Orders / Items)</div>`;
        for (let i = 0; i < filtered.length; i++) {
            const it = filtered[i];
            const sel = it.value === curVal ? ' selected' : '';
            html += `<div class="pot-dd-item${sel}" data-value="${this.escapeHtml(it.value)}" data-label="${this.escapeHtml(it.label)}">${this.escapeHtml(it.label)}</div>`;
        }
        st.list.innerHTML = html;
    },

    bindEvents: function() {
        const self = window.PurchaseOrderTracker;
        if (self.handleKeydown) {
            document.removeEventListener('keydown', self.handleKeydown);
        }

        document.getElementById('chk_pot_order').addEventListener('change', () => self.toggleFilters());
        document.getElementById('chk_pot_vendor').addEventListener('change', () => self.toggleFilters());
        document.getElementById('chk_pot_item').addEventListener('change', () => self.toggleFilters());

        document.getElementById('pot_sort_asc').addEventListener('change', async () => {
            await self.reloadOrdersDropdown();
            if (self.masterData.length > 0) self.search();
        });
        document.getElementById('pot_show_completed').addEventListener('change', async () => {
            await self.reloadOrdersDropdown();
            self.search();
        });
        document.getElementById('pot_group_mode').addEventListener('change', (e) => {
            const btn = document.getElementById('pot_btn_toggle_all');
            if (btn) btn.style.display = e.target.checked ? 'inline-block' : 'none';
            self.renderMasterGrid();
        });
        document.getElementById('pot_btn_toggle_all').addEventListener('click', () => {
            self.allExpanded = !self.allExpanded;
            const btn = document.getElementById('pot_btn_toggle_all');
            if (btn) btn.textContent = self.allExpanded ? 'Collapse All' : 'Expand All';
            self.expandedOrders = {};
            if (self.allExpanded) {
                self.masterData.forEach(r => { self.expandedOrders[String(r.order_no)] = true; });
            }
            self.renderMasterGrid();
        });

        // Master grid click & dblclick
        const masterTbody = document.getElementById('pot_master_tbody');
        masterTbody.addEventListener('click', (e) => {
            const grpTr = e.target.closest('tr.pot-group-row');
            if (grpTr) {
                const ord = grpTr.dataset.order;
                self.expandedOrders[ord] = !self.expandedOrders[ord];
                self.renderMasterGrid();
                return;
            }
            const tr = e.target.closest('tr[data-idx]');
            if (!tr) return;
            const idx = parseInt(tr.dataset.idx, 10);
            if (!isNaN(idx)) self.selectRow(idx);
        });

        // Detail grid dblclick
        const detailTbody = document.getElementById('pot_detail_tbody');
        detailTbody.addEventListener('dblclick', (e) => {
            const tr = e.target.closest('tr[data-voucher]');
            if (!tr) return;
            const vNo = tr.dataset.voucher;
            if (vNo) self.openInvoice(vNo);
        });

        // Scoped keyboard navigation
        const rootEl = document.getElementById('pot_root');
        if (rootEl) {
            rootEl.addEventListener('keydown', (e) => {
                if (e.target.closest('input, select, textarea, .pot-dd-trigger')) return;
                const navKeys = ['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', 'Home', 'End'];
                if (!navKeys.includes(e.key)) return;

                const rows = Array.from(masterTbody.querySelectorAll('tr[data-idx]'));
                if (!rows.length) return;
                e.preventDefault();
                e.stopPropagation();

                const curPos = rows.findIndex(r => r.classList.contains('selected'));
                const container = document.getElementById('pot_master_scroll');
                const rowH = rows[0] ? (rows[0].offsetHeight || 22) : 22;
                const pageStep = container ? Math.max(10, Math.floor(container.clientHeight / rowH) - 1) : 12;

                let targetPos = curPos;
                if (e.key === 'ArrowDown') targetPos = curPos < 0 ? 0 : Math.min(rows.length - 1, curPos + 1);
                else if (e.key === 'ArrowUp') targetPos = curPos < 0 ? 0 : Math.max(0, curPos - 1);
                else if (e.key === 'PageDown') targetPos = curPos < 0 ? Math.min(rows.length - 1, pageStep) : Math.min(rows.length - 1, curPos + pageStep);
                else if (e.key === 'PageUp') targetPos = curPos < 0 ? 0 : Math.max(0, curPos - pageStep);
                else if (e.key === 'Home') targetPos = 0;
                else if (e.key === 'End') targetPos = rows.length - 1;

                const idx = parseInt(rows[targetPos].dataset.idx, 10);
                if (!isNaN(idx)) self.selectRow(idx);
            });
        }
    },

    loadDropdownData: async function() {
        const self = window.PurchaseOrderTracker;
        const session = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
        const companyId = window.selectedCompanyId || session.company_id || 1;

        const safeJson = async (url) => {
            try {
                const res = await fetch(url);
                if (!res.ok) return null;
                return await res.json();
            } catch (e) {
                console.error('Lookup error:', url, e);
                return null;
            }
        };

        const showCompleted = document.getElementById('pot_show_completed').checked ? '1' : '0';
        const sortOrder = document.getElementById('pot_sort_asc').checked ? 'asc' : 'desc';

        const [vendors, items, ordersResp] = await Promise.all([
            safeJson(`api/maintain.php?action=get_vendors&company_id=${companyId}`),
            safeJson(`api/sale_order.php?action=get_all_items&company_id=${companyId}`),
            safeJson(`api/purchase_order_tracker.php?action=get_orders&company_id=${companyId}&show_completed=${showCompleted}&sort_order=${sortOrder}`)
        ]);

        if (Array.isArray(vendors)) self.vendors = vendors;
        if (Array.isArray(items)) self.items = items;
        if (ordersResp && ordersResp.status === 'success') {
            self.populateOrdersDropdown(ordersResp.records || []);
        }
    },

    reloadOrdersDropdown: async function() {
        const session = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
        const companyId = window.selectedCompanyId || session.company_id || 1;
        const showCompleted = document.getElementById('pot_show_completed').checked ? '1' : '0';
        const sortOrder = document.getElementById('pot_sort_asc').checked ? 'asc' : 'desc';
        try {
            const res = await fetch(`api/purchase_order_tracker.php?action=get_orders&company_id=${companyId}&show_completed=${showCompleted}&sort_order=${sortOrder}`);
            if (res.ok) {
                const d = await res.json();
                if (d.status === 'success') this.populateOrdersDropdown(d.records || []);
            }
        } catch (e) { console.error(e); }
    },

    populateOrdersDropdown: function(records) {
        if (!this.ddState) return;
        this.ddState.items = (records || []).map(ord => {
            const dateStr = this.formatSafeDate(ord.date);
            const label = `${ord.order_no} (Dated ${dateStr}) ${ord.vendor_name || ''}`.trim();
            return { value: String(ord.order_no), label };
        });
        this.ddState.hidden.value = '';
        this.ddState.trigger.textContent = 'ALL (All Orders / Items)';
        this.renderOrderDropdownList('');
    },

    setupSuggest: function(codeId, nameId, hiddenId, suggestId, getDataFn, codeField, nameField) {
        const codeInput = document.getElementById(codeId);
        const nameInput = document.getElementById(nameId);
        const hiddenInput = document.getElementById(hiddenId);
        const suggest = document.getElementById(suggestId);
        if (!codeInput || !nameInput || !suggest) return;

        let activeIdx = -1;

        const highlight = (items) => {
            items.forEach((it, i) => {
                it.classList.toggle('active', i === activeIdx);
                if (i === activeIdx) it.scrollIntoView({ block: 'nearest' });
            });
        };

        const showSuggest = (val) => {
            const q = (val || '').trim().toLowerCase();
            if (!q) { suggest.style.display = 'none'; return; }
            const data = getDataFn() || [];
            const matches = data.filter(item =>
                (item[codeField] && String(item[codeField]).toLowerCase().includes(q)) ||
                (item[nameField] && String(item[nameField]).toLowerCase().includes(q))
            ).slice(0, 30);

            if (!matches.length) { suggest.style.display = 'none'; return; }
            suggest.innerHTML = matches.map((m, idx) =>
                `<div data-idx="${idx}">${this.escapeHtml(m[codeField] || '')} - ${this.escapeHtml(m[nameField] || '')}</div>`
            ).join('');
            suggest.querySelectorAll('div').forEach((div, idx) => {
                div.addEventListener('click', () => {
                    const m = matches[idx];
                    codeInput.value = m[codeField] || '';
                    nameInput.value = m[nameField] || '';
                    hiddenInput.value = m.coa_list_id || m.id;
                    suggest.style.display = 'none';
                });
            });
            suggest.style.display = 'block';
            activeIdx = -1;
        };

        const onKeydown = (e) => {
            if (suggest.style.display !== 'block') return;
            const items = suggest.querySelectorAll('div');
            if (!items.length) return;
            if (e.key === 'ArrowDown') {
                e.preventDefault();
                activeIdx = (activeIdx + 1) % items.length;
                highlight(items);
            } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                activeIdx = (activeIdx - 1 + items.length) % items.length;
                highlight(items);
            } else if (e.key === 'Enter') {
                e.preventDefault();
                const target = items[activeIdx >= 0 ? activeIdx : 0];
                if (target) target.click();
            } else if (e.key === 'Escape') {
                suggest.style.display = 'none';
            }
        };

        codeInput.addEventListener('input', (e) => { hiddenInput.value = ''; showSuggest(e.target.value); });
        nameInput.addEventListener('input', (e) => { hiddenInput.value = ''; showSuggest(e.target.value); });
        codeInput.addEventListener('keydown', onKeydown);
        nameInput.addEventListener('keydown', onKeydown);

        if (!window[`_potSug_${suggestId}`]) {
            window[`_potSug_${suggestId}`] = true;
            document.addEventListener('click', (e) => {
                const c = document.getElementById(codeId);
                const n = document.getElementById(nameId);
                const s = document.getElementById(suggestId);
                if (s && e.target !== c && e.target !== n && !s.contains(e.target)) {
                    s.style.display = 'none';
                }
            });
        }
    },

    toggleFilters: function() {
        const chkOrder = document.getElementById('chk_pot_order').checked;
        if (this.ddState) {
            this.ddState.root.classList.toggle('disabled', !chkOrder);
            if (!chkOrder) this.ddState.root.classList.remove('open');
        }

        const chkVendor = document.getElementById('chk_pot_vendor').checked;
        document.getElementById('pot_vendor_code').disabled = !chkVendor;
        document.getElementById('pot_vendor_name').disabled = !chkVendor;
        if (!chkVendor) {
            document.getElementById('pot_vendor_id').value = '';
            document.getElementById('pot_vendor_code').value = '';
            document.getElementById('pot_vendor_name').value = '';
        }

        const chkItem = document.getElementById('chk_pot_item').checked;
        document.getElementById('pot_item_code').disabled = !chkItem;
        document.getElementById('pot_item_name').disabled = !chkItem;
        if (!chkItem) {
            document.getElementById('pot_item_id').value = '';
            document.getElementById('pot_item_code').value = '';
            document.getElementById('pot_item_name').value = '';
        }
    },

    search: async function() {
        const self = window.PurchaseOrderTracker;
        const masterTbody = document.getElementById('pot_master_tbody');
        const detailTbody = document.getElementById('pot_detail_tbody');
        const loading = document.getElementById('pot_master_loading');

        masterTbody.innerHTML = '';
        detailTbody.innerHTML = '';
        loading.style.display = 'block';

        const session = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
        const companyId = window.selectedCompanyId || session.company_id || 1;
        const showCompleted = document.getElementById('pot_show_completed').checked ? '1' : '0';
        const sortOrder = document.getElementById('pot_sort_asc').checked ? 'asc' : 'desc';

        let url = `api/purchase_order_tracker.php?action=get_master&company_id=${companyId}&show_completed=${showCompleted}&sort_order=${sortOrder}`;

        if (document.getElementById('chk_pot_order').checked) {
            const ordNo = document.getElementById('pot_order_no').value;
            if (ordNo) url += `&order_no=${encodeURIComponent(ordNo)}`;
        }
        if (document.getElementById('chk_pot_vendor').checked) {
            const vendorId = document.getElementById('pot_vendor_id').value;
            if (!vendorId) {
                alert('Please select a valid Vendor from the dropdown list.');
                loading.style.display = 'none';
                return;
            }
            url += `&vendor_id=${encodeURIComponent(vendorId)}`;
        }
        if (document.getElementById('chk_pot_item').checked) {
            const itemId = document.getElementById('pot_item_id').value;
            if (!itemId) {
                alert('Please select a valid Inventory Item from the dropdown list.');
                loading.style.display = 'none';
                return;
            }
            url += `&item_id=${encodeURIComponent(itemId)}`;
        }

        try {
            const res = await fetch(url);
            const result = await res.json();
            loading.style.display = 'none';

            if (result.status === 'success') {
                self.masterData = result.records || [];
                self.recordsCount = self.masterData.length;
                self.selectedIndex = -1;
                self.renderMasterGrid();
                if (self.recordsCount > 0) {
                    self.selectRow(0);
                }
            } else {
                alert(result.error || 'Failed to fetch data');
            }
        } catch (err) {
            loading.style.display = 'none';
            alert('Error fetching master data: ' + err.message);
        }
    },

    renderMasterGrid: function() {
        const masterTbody = document.getElementById('pot_master_tbody');
        if (!masterTbody) return;

        if (!this.masterData || this.masterData.length === 0) {
            masterTbody.innerHTML = '<tr><td colspan="9" style="text-align:center; padding:12px; color:#64748b;">No records found</td></tr>';
            return;
        }

        const isGrouped = document.getElementById('pot_group_mode') && document.getElementById('pot_group_mode').checked;

        if (!isGrouped) {
            const rowsHtml = new Array(this.masterData.length);
            for (let i = 0; i < this.masterData.length; i++) {
                const row = this.masterData[i];
                rowsHtml[i] = `
                    <tr data-idx="${i}">
                        <td style="text-align: center;">${i + 1}</td>
                        <td style="text-align: center;">${this.escapeHtml(row.order_no || '')}</td>
                        <td style="text-align: center;">${this.formatSafeDate(row.date)}</td>
                        <td title="${this.escapeHtml(row.party || '')}">${this.escapeHtml(row.party || '')}</td>
                        <td style="text-align: center;">${this.escapeHtml(row.item_code || '')}</td>
                        <td title="${this.escapeHtml(row.item_name || '')}">${this.escapeHtml(row.item_name || '')}</td>
                        <td style="text-align: right;">${this.formatNum(row.qty_ordered)}</td>
                        <td style="text-align: right;">${this.formatNum(row.qty_supplied)}</td>
                        <td style="text-align: right;">${this.formatNum(row.balance)}</td>
                    </tr>
                `;
            }
            masterTbody.innerHTML = rowsHtml.join('');
            return;
        }

        // Grouped by order_no
        const groups = [];
        const groupMap = {};
        this.masterData.forEach((row, idx) => {
            const key = String(row.order_no || '');
            if (!groupMap[key]) {
                groupMap[key] = { order_no: key, date: row.date, party: row.party, ord: 0, sup: 0, bal: 0, rows: [] };
                groups.push(groupMap[key]);
            }
            groupMap[key].ord += parseFloat(row.qty_ordered) || 0;
            groupMap[key].sup += parseFloat(row.qty_supplied) || 0;
            groupMap[key].bal += parseFloat(row.balance) || 0;
            groupMap[key].rows.push({ row, idx });
        });

        let html = '';
        groups.forEach(g => {
            const isOpen = !!this.expandedOrders[g.order_no];
            html += `
                <tr class="pot-group-row" data-order="${this.escapeHtml(g.order_no)}">
                    <td style="text-align: center;">${isOpen ? '[-]' : '[+]'}</td>
                    <td style="text-align: center;">#${this.escapeHtml(g.order_no)}</td>
                    <td style="text-align: center;">${this.formatSafeDate(g.date)}</td>
                    <td colspan="3">${this.escapeHtml(g.party || '')} <span style="font-weight:normal; color:#64748b;">(${g.rows.length} items)</span></td>
                    <td style="text-align: right;">${this.formatNum(g.ord)}</td>
                    <td style="text-align: right;">${this.formatNum(g.sup)}</td>
                    <td style="text-align: right;">${this.formatNum(g.bal)}</td>
                </tr>
            `;
            if (isOpen) {
                g.rows.forEach(({ row, idx }) => {
                    html += `
                        <tr data-idx="${idx}">
                            <td style="text-align: center;">${idx + 1}</td>
                            <td style="text-align: center;">${this.escapeHtml(row.order_no || '')}</td>
                            <td style="text-align: center;">${this.formatSafeDate(row.date)}</td>
                            <td title="${this.escapeHtml(row.party || '')}">${this.escapeHtml(row.party || '')}</td>
                            <td style="text-align: center;">${this.escapeHtml(row.item_code || '')}</td>
                            <td title="${this.escapeHtml(row.item_name || '')}">${this.escapeHtml(row.item_name || '')}</td>
                            <td style="text-align: right;">${this.formatNum(row.qty_ordered)}</td>
                            <td style="text-align: right;">${this.formatNum(row.qty_supplied)}</td>
                            <td style="text-align: right;">${this.formatNum(row.balance)}</td>
                        </tr>
                    `;
                });
            }
        });
        masterTbody.innerHTML = html;
    },

    selectRow: function(index) {
        const self = window.PurchaseOrderTracker;
        if (index < 0 || index >= self.recordsCount) return;
        self.selectedIndex = index;

        const tbody = document.getElementById('pot_master_tbody');
        if (!tbody) return;

        const prev = tbody.querySelector('tr.selected');
        if (prev) prev.classList.remove('selected');
        const target = tbody.querySelector(`tr[data-idx="${index}"]`);
        if (target) {
            target.classList.add('selected');
            target.scrollIntoView({ block: 'nearest' });
            const rootEl = document.getElementById('pot_root');
            if (rootEl && document.activeElement !== rootEl) {
                rootEl.focus({ preventScroll: true });
            }
        }

        const selectedRecord = self.masterData[index];
        if (selectedRecord) {
            self.loadDetails(selectedRecord.order_no, selectedRecord.item_coa_id);
        }
    },

    loadDetails: async function(orderNo, itemId) {
        const detailTbody = document.getElementById('pot_detail_tbody');
        const loading = document.getElementById('pot_detail_loading');

        detailTbody.innerHTML = '';
        loading.style.display = 'block';

        const session = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
        const companyId = window.selectedCompanyId || session.company_id || 1;
        const url = `api/purchase_order_tracker.php?action=get_detail&company_id=${companyId}&order_no=${encodeURIComponent(orderNo)}&item_id=${encodeURIComponent(itemId)}`;

        try {
            const res = await fetch(url);
            const result = await res.json();
            loading.style.display = 'none';

            if (result.status === 'success') {
                const recs = result.records || [];
                if (!recs.length) {
                    detailTbody.innerHTML = '<tr><td colspan="10" style="text-align:center; padding:10px; color:#64748b;">No supply invoices found for this item</td></tr>';
                    return;
                }
                const html = recs.map(row => {
                    const prefix = (row.is_tax_invoice == 1) ? 'PtV ' : 'PV ';
                    const displayVoucher = row.voucher_no ? prefix + row.voucher_no : '';
                    return `
                        <tr data-voucher="${this.escapeHtml(row.voucher_no || '')}">
                            <td style="text-align: center;">&bull;</td>
                            <td style="text-align: center;">${this.escapeHtml(displayVoucher)}</td>
                            <td style="text-align: center;">${this.formatSafeDate(row.date)}</td>
                            <td style="text-align: right;">${this.formatNum(row.quantity)}</td>
                            <td style="text-align: center;">${this.escapeHtml(row.unit || '')}</td>
                            <td style="text-align: right;">${this.formatNum(row.rate)}</td>
                            <td style="text-align: right;">${this.formatNum(row.value_excl_tax)}</td>
                            <td style="text-align: right;">${this.formatNum(row.gst_rate)}</td>
                            <td style="text-align: right;">${this.formatNum(row.gst_amount)}</td>
                            <td style="text-align: right;">${this.formatNum(row.value_incl_tax)}</td>
                        </tr>
                    `;
                }).join('');
                detailTbody.innerHTML = html;
            }
        } catch (err) {
            loading.style.display = 'none';
            console.error('Error fetching detail data:', err);
        }
    },

    openInvoice: function(voucherNo) {
        if (!voucherNo) return;
        const session = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
        const companyId = window.selectedCompanyId || session.company_id || 1;

        const initCb = async () => {
            try {
                if (window.PIModule && window.PIModule.init) await window.PIModule.init();
                const invoiceRes = await fetch(`api/purchases.php?action=get_invoice&serial_no=${voucherNo}&company_id=${companyId}`);
                if (invoiceRes.ok) {
                    const invData = await invoiceRes.json();
                    if (invData && !invData.error && window.PIModule && window.PIModule.loadInvoiceData) {
                        window.PIModule.loadInvoiceData(invData);
                    }
                }
            } catch (e) { console.error('Error auto-loading Purchase Invoice:', e); }
        };
        window.openModularPopup('Navigation/Purchases/purchase_invoice.html', 'fa-file-invoice-dollar', 'Purchase Invoice', initCb, 'Purchase Invoice', true, true);
    },

    printReport: async function() {
        if (!this.masterData || this.masterData.length === 0) {
            alert('No data to print!');
            return;
        }

        const session = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
        const companyId = window.selectedCompanyId || session.company_id || 1;
        const userName = session.name || session.username || 'User';
        const themePrimary = (getComputedStyle(document.documentElement).getPropertyValue('--theme-primary') || '').trim() || '#1F4E79';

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
        } catch (e) { }

        const companyName = companyInfo.name || session.company_name || 'SOFTIFYX TECHNOLOGIES';
        const actualLogo = (typeof window.getCompanyLogo === 'function') ? window.getCompanyLogo() : ((typeof logoData !== 'undefined' && logoData) ? logoData : 'assets/logos/logo.png');
        const logoImg = `<img src="${actualLogo}" style="max-height:60px; display:inline-block;">`;

        let contactParts = [];
        if (companyInfo.address) contactParts.push(companyInfo.address);
        if (companyInfo.phone)   contactParts.push('Phone: ' + companyInfo.phone);
        if (companyInfo.email)   contactParts.push('Email: ' + companyInfo.email);
        const contactLine = contactParts.length > 0
            ? `<div style="font-size:11px; color:#555; margin-top:2px; font-weight:normal;">${this.escapeHtml(contactParts.join(' | '))}</div>`
            : '';

        let tOrd = 0, tSup = 0, tBal = 0;
        const rowsHtml = this.masterData.map((row, idx) => {
            const ord = parseFloat(row.qty_ordered) || 0;
            const sup = parseFloat(row.qty_supplied) || 0;
            const bal = parseFloat(row.balance) || 0;
            tOrd += ord; tSup += sup; tBal += bal;

            return `
                <tr>
                    <td style="text-align:center;">${idx + 1}</td>
                    <td style="text-align:center;">${this.escapeHtml(row.order_no || '')}</td>
                    <td style="text-align:center;">${this.formatSafeDate(row.date)}</td>
                    <td style="text-align:left;">${this.escapeHtml(row.party || '')}</td>
                    <td style="text-align:center;">${this.escapeHtml(row.item_code || '')}</td>
                    <td style="text-align:left;">${this.escapeHtml(row.item_name || '')}</td>
                    <td style="text-align:right;">${this.formatNum(ord)}</td>
                    <td style="text-align:right;">${this.formatNum(sup)}</td>
                    <td style="text-align:right;">${this.formatNum(bal)}</td>
                </tr>
            `;
        }).join('');

        const win = window.open('', '_blank');
        win.document.write(`
            <!DOCTYPE html>
            <html>
            <head>
                <title>Purchase Order Tracking</title>
                <style>
                    body { font-family: Arial, sans-serif; font-size: 10px; margin: 14px; }
                    @page { size: landscape; margin: 8mm; }
                    .hdr { display: flex; align-items: center; justify-content: space-between; margin-bottom: 8px; padding-bottom: 6px; border-bottom: 2px solid ${themePrimary}; }
                    .hdr-left { width: 110px; text-align: left; }
                    .hdr-center { flex: 1; text-align: center; }
                    .hdr-right { width: 110px; text-align: right; }
                    .hdr h1 { margin: 0; font-size: 16px; color: ${themePrimary}; }
                    .hdr h2 { margin: 4px 0 0; font-size: 12.5px; color: #444; }
                    table { width: 100%; border-collapse: collapse; margin-top: 8px; }
                    th, td { border: 1px solid #cbd5e1; padding: 3px 5px; }
                    th { background-color: ${themePrimary}; color: #ffffff; text-align: center; font-size: 9.5px; }
                    .tot-row { font-weight: bold; background-color: #f1f5f9; }
                </style>
            </head>
            <body>
                <div class="hdr">
                    <div class="hdr-left">${logoImg}</div>
                    <div class="hdr-center">
                        <h1>${this.escapeHtml(companyName)}</h1>
                        ${contactLine}
                        <h2>Purchase Order Tracking</h2>
                    </div>
                    <div class="hdr-right"></div>
                </div>
                <table>
                    <thead>
                        <tr>
                            <th>#</th>
                            <th>Order No.</th>
                            <th>Date</th>
                            <th style="text-align:left;">Party</th>
                            <th>Item Code</th>
                            <th style="text-align:left;">Item Name</th>
                            <th style="text-align:right;">Qty Ordered</th>
                            <th style="text-align:right;">Qty Supplied</th>
                            <th style="text-align:right;">Balance</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${rowsHtml}
                    </tbody>
                    <tfoot>
                        <tr class="tot-row">
                            <td colspan="6" style="text-align:right;">Totals</td>
                            <td style="text-align:right;">${this.formatNum(tOrd)}</td>
                            <td style="text-align:right;">${this.formatNum(tSup)}</td>
                            <td style="text-align:right;">${this.formatNum(tBal)}</td>
                        </tr>
                    </tfoot>
                </table>
                <div style="display:flex; justify-content:space-between; color:#777; font-size:9px; margin-top:14px; font-style:italic;">
                    <span>Printed by: ${this.escapeHtml(userName)}</span>
                    <span>Generated: ${new Date().toLocaleString()} | SoftifyX ERP</span>
                </div>
                <script>
                    window.onload = function() { window.print(); window.close(); }
                </script>
            </body>
            </html>
        `);
        win.document.close();
    }
};

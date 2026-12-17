window.ViewInventoryLedgersModule = {
    items: [],
    ledgerData: [],
    itemMeta: { group: 'Other' },
    locations: [],
    isInitialized: false,
    selectedIndex: -1,
    _outsideClickBound: false,

    getLocalDateStr: function() {
        const d = new Date();
        return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    },

    formatNumber: function(val, allowZero = true) {
        const num = parseFloat(val) || 0;
        if (!allowZero && num === 0) return '';
        return num.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    },

    escapeHtml: function(str) {
        return String(str == null ? '' : str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;');
    },

    getEl: function(id) {
        const els = document.querySelectorAll('#' + id);
        return els.length > 0 ? els[els.length - 1] : null;
    },

    init: async function() {
        try {
            const self = window.ViewInventoryLedgersModule;
            const marker = self.getEl('vil_btn_display');
            if (marker && marker.dataset.vilBound === '1') return;
            if (marker) marker.dataset.vilBound = '1';
            self.isInitialized = true;
            self.ledgerData = [];
            self.itemMeta = { group: 'Other' };
            self.selectedIndex = -1;

            self.bindEvents();
            self.initCustomDropdowns();
            await self.fetchLookupData();
            self.setupSmartSearch();
            self.setDefaultDates();
            self.renderTable();

            if (window.__pendingDirectLedgerItem) {
                const p = window.__pendingDirectLedgerItem;
                delete window.__pendingDirectLedgerItem;
                setTimeout(() => {
                    self.loadDirectItem(p.itemId, p.itemCode, p.itemName, p.fromDate, p.toDate);
                }, 100);
            }
        } catch (e) {
            alert('Init Error: ' + e.message);
        }
    },

    loadDirectItem: async function(itemId, itemCode, itemName, fromDate, toDate) {
        try {
            const self = window.ViewInventoryLedgersModule;
            if (!self.isInitialized) {
                await self.init();
            } else if (!self.items || self.items.length === 0) {
                await self.fetchLookupData();
            }

            const vc = self.getEl('vil_item_code');
            const vn = self.getEl('vil_item_name');
            if (!vc || !vn) {
                setTimeout(() => self.loadDirectItem(itemId, itemCode, itemName, fromDate, toDate), 100);
                return;
            }

            if ((!itemCode || !itemName) && self.items && self.items.length > 0) {
                const found = self.items.find(it => String(it.id) === String(itemId));
                if (found) {
                    if (!itemCode) itemCode = found.item_code;
                    if (!itemName) itemName = found.item_name;
                }
            }

            vc.value = itemCode || '';
            vc.setAttribute('data-id', itemId);
            vn.value = itemName || '';

            if (fromDate || toDate) {
                const chkPeriod = self.getEl('vil_use_period');
                const fromEl = self.getEl('vil_from_date');
                const toEl = self.getEl('vil_to_date');

                if (chkPeriod) {
                    chkPeriod.checked = true;
                    if (fromEl) fromEl.disabled = false;
                    if (toEl) toEl.disabled = false;
                }
                if (fromEl && fromDate) fromEl.value = fromDate;
                if (toEl && toDate) toEl.value = toDate;
            }

            self.fetchLedger();
        } catch (err) {
            console.error('loadDirectItem error:', err);
        }
    },

    setDefaultDates: function() {
        const self = window.ViewInventoryLedgersModule;
        const today = self.getLocalDateStr();
        const fromEl = self.getEl('vil_from_date');
        const toEl = self.getEl('vil_to_date');
        if (fromEl) fromEl.value = today;
        if (toEl) toEl.value = today;
    },

    bindEvents: function() {
        const self = window.ViewInventoryLedgersModule;

        self.getEl('vil_use_location').addEventListener('change', function() {
            const locSel = self.getEl('vil_location_id');
            if (locSel) {
                locSel.disabled = !this.checked;
                if (!this.checked) locSel.value = '';
            }
            self.setDropdownDisabled('vil_dd_location', !this.checked);
            if (!this.checked) self.syncCustomDropdown('vil_location_id', 'vil_dd_location');
        });

        self.getEl('vil_use_period').addEventListener('change', function() {
            self.getEl('vil_from_date').disabled = !this.checked;
            self.getEl('vil_to_date').disabled = !this.checked;
        });

        self.getEl('vil_btn_display').onclick = () => self.fetchLedger();
        self.getEl('vil_btn_print').onclick = () => self.printLedger();
        self.getEl('vil_btn_excel').onclick = () => self.exportExcel();
        self.getEl('vil_btn_print_multiple').onclick = () => {
            if (window.hideAllDropdowns) window.hideAllDropdowns();
            window.openModularPopup('Navigation/Reports/print_inventory_ledgers.html', 'fa-layer-group', 'Print Inventory Ledgers', () => {
                if (window.PrintInventoryLedgersModule) window.PrintInventoryLedgersModule.init();
            }, 'Print Inventory Ledgers', true, true);
        };

        const tbody = self.getEl('vil_tbody');
        if (tbody) {
            tbody.addEventListener('click', (e) => {
                const tr = e.target.closest('tr[data-idx]');
                if (tr) {
                    self.selectedIndex = parseInt(tr.dataset.idx, 10);
                    self.updateGridSelection(true);
                }
            });
            tbody.addEventListener('dblclick', (e) => {
                const tr = e.target.closest('tr[data-idx]');
                if (tr) {
                    const row = self.ledgerData[parseInt(tr.dataset.idx, 10)];
                    if (row) self.openVoucher(row.source_type, row.source_sn, row.is_tax, row.source_id);
                }
            });
        }

        if (!self._docKeyBound) {
            self._docKeyBound = true;
            document.addEventListener('keydown', self.handleKeydown);
        }
    },

    initCustomDropdowns: function() {
        const self = window.ViewInventoryLedgersModule;
        const root = self.getEl('vil_root');
        if (!root) return;

        root.querySelectorAll('.vil-dd').forEach(dd => {
            const trigger = dd.querySelector('.vil-dd-trigger');
            const search = dd.querySelector('.vil-dd-search');
            const list = dd.querySelector('.vil-dd-list');

            trigger.addEventListener('click', (e) => {
                e.stopPropagation();
                if (dd.classList.contains('disabled')) return;
                const wasOpen = dd.classList.contains('open');
                root.querySelectorAll('.vil-dd.open').forEach(o => o.classList.remove('open'));
                if (!wasOpen) {
                    dd.classList.add('open');
                    if (search) {
                        search.value = '';
                        list.querySelectorAll('.vil-dd-opt').forEach(opt => opt.style.display = '');
                        setTimeout(() => search.focus(), 10);
                    }
                }
            });

            if (search) {
                search.addEventListener('input', () => {
                    const q = search.value.trim().toLowerCase();
                    list.querySelectorAll('.vil-dd-opt').forEach(opt => {
                        opt.style.display = opt.textContent.toLowerCase().includes(q) ? '' : 'none';
                    });
                });
                search.addEventListener('click', (e) => e.stopPropagation());
            }

            list.addEventListener('click', (e) => {
                const opt = e.target.closest('.vil-dd-opt');
                if (!opt) return;
                const val = opt.dataset.value || '';
                dd.dataset.value = val;
                trigger.textContent = opt.textContent;
                list.querySelectorAll('.vil-dd-opt').forEach(o => o.classList.remove('active'));
                opt.classList.add('active');
                dd.classList.remove('open');

                const sel = self.getEl('vil_location_id');
                if (sel) sel.value = val;
            });
        });

        if (!self._outsideClickBound) {
            self._outsideClickBound = true;
            document.addEventListener('click', (e) => {
                if (!e.target.closest('#vil_root .vil-dd')) {
                    document.querySelectorAll('#vil_root .vil-dd.open').forEach(o => o.classList.remove('open'));
                }
            });
        }
    },

    setDropdownDisabled: function(ddId, isDisabled) {
        const dd = this.getEl(ddId);
        if (!dd) return;
        const trigger = dd.querySelector('.vil-dd-trigger');
        dd.classList.toggle('disabled', isDisabled);
        if (trigger) trigger.disabled = isDisabled;
        if (isDisabled) dd.classList.remove('open');
    },

    syncCustomDropdown: function(selectId, ddId) {
        const sel = this.getEl(selectId);
        const dd = this.getEl(ddId);
        if (!sel || !dd) return;
        const list = dd.querySelector('.vil-dd-list');
        const trigger = dd.querySelector('.vil-dd-trigger');
        const curVal = sel.value;

        list.innerHTML = Array.from(sel.options).map(opt => {
            const isAct = opt.value === curVal;
            return `<div class="vil-dd-opt${isAct ? ' active' : ''}" data-value="${this.escapeHtml(opt.value)}">${this.escapeHtml(opt.text)}</div>`;
        }).join('');

        const activeOpt = sel.options[sel.selectedIndex] || sel.options[0];
        if (activeOpt) {
            dd.dataset.value = activeOpt.value;
            trigger.textContent = activeOpt.text;
        }
    },

    fetchLookupData: async function() {
        const self = window.ViewInventoryLedgersModule;
        const session = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
        const companyId = window.selectedCompanyId || session.company_id || 1;

        try {
            const res = await fetch(`api/inventory_ledgers.php?action=get_lookups&company_id=${companyId}`);
            if (res.ok) {
                const data = await res.json();
                if (data.items) self.items = data.items;
                if (data.locations) {
                    self.locations = data.locations;
                    const locSelect = self.getEl('vil_location_id');
                    locSelect.innerHTML = '<option value="">Select Location...</option>';
                    data.locations.forEach(loc => {
                        const opt = document.createElement('option');
                        opt.value = loc.id;
                        opt.textContent = loc.name;
                        locSelect.appendChild(opt);
                    });
                    self.syncCustomDropdown('vil_location_id', 'vil_dd_location');
                }
            }
        } catch (e) {
            console.error('Fetch Lookup Error:', e);
        }
    },

    setupSmartSearch: function() {
        const self = window.ViewInventoryLedgersModule;
        const vc = self.getEl('vil_item_code');
        const vcs = self.getEl('vil_item_suggest_code');
        const vn = self.getEl('vil_item_name');
        if (!vc || !vcs || !vn) return;

        function setItem(m) {
            vc.value = m.item_code;
            vc.setAttribute('data-id', m.id);
            vn.value = m.item_name;
        }

        vc.oninput = () => {
            const q = vc.value.toLowerCase().trim();
            vcs.innerHTML = '';
            if (!q) {
                vcs.style.display = 'none';
                vc.removeAttribute('data-id');
                vn.value = '';
                return;
            }
            const matches = self.items.filter(d =>
                (d.item_code && String(d.item_code).toLowerCase().includes(q)) ||
                (d.item_name && String(d.item_name).toLowerCase().includes(q))
            ).slice(0, 25);

            if (matches.length > 0) {
                vcs.innerHTML = matches.map((m, idx) =>
                    `<div class="vil-suggest-item" data-idx="${idx}" data-id="${self.escapeHtml(m.id)}" data-code="${self.escapeHtml(m.item_code)}" data-name="${self.escapeHtml(m.item_name)}"><b>${self.escapeHtml(m.item_code)}</b> - ${self.escapeHtml(m.item_name)}</div>`
                ).join('');
                vcs.style.display = 'block';
                vcs.dataset.activeIndex = -1;
            } else {
                vcs.style.display = 'none';
            }
        };

        vcs.addEventListener('mousedown', (e) => {
            const div = e.target.closest('.vil-suggest-item');
            if (!div) return;
            setItem({ id: div.dataset.id, item_code: div.dataset.code, item_name: div.dataset.name });
            vcs.style.display = 'none';
        });

        vc.onkeydown = (e) => {
            const items = vcs.querySelectorAll('.vil-suggest-item');
            let active = parseInt(vcs.dataset.activeIndex || -1, 10);

            if (vcs.style.display === 'block' && items.length > 0) {
                if (e.key === 'ArrowDown') {
                    e.preventDefault();
                    active = (active + 1) % items.length;
                    vcs.dataset.activeIndex = active;
                    items.forEach((item, idx) => {
                        item.classList.toggle('active', idx === active);
                        if (idx === active) item.scrollIntoView({ block: 'nearest' });
                    });
                } else if (e.key === 'ArrowUp') {
                    e.preventDefault();
                    active = (active - 1 + items.length) % items.length;
                    vcs.dataset.activeIndex = active;
                    items.forEach((item, idx) => {
                        item.classList.toggle('active', idx === active);
                        if (idx === active) item.scrollIntoView({ block: 'nearest' });
                    });
                } else if (e.key === 'Enter' && active >= 0 && items[active]) {
                    e.preventDefault();
                    const div = items[active];
                    setItem({ id: div.dataset.id, item_code: div.dataset.code, item_name: div.dataset.name });
                    vcs.style.display = 'none';
                } else if (e.key === 'Escape') {
                    vcs.style.display = 'none';
                }
            } else if (e.key === 'Enter') {
                e.preventDefault();
                self.fetchLedger();
            }
        };

        vc.addEventListener('focus', function() { this.select(); });
        vc.onblur = () => setTimeout(() => { vcs.style.display = 'none'; }, 180);
    },

    fetchLedger: async function() {
        const self = window.ViewInventoryLedgersModule;
        const vc = self.getEl('vil_item_code');
        let itemId = vc ? vc.getAttribute('data-id') : null;

        if (!itemId && vc && vc.value.trim() !== '') {
            const match = self.items.find(i => i.item_code.toLowerCase() === vc.value.trim().toLowerCase());
            if (match) {
                itemId = match.id;
                vc.setAttribute('data-id', itemId);
                self.getEl('vil_item_name').value = match.item_name;
            }
        }

        if (!itemId) {
            alert('Please select an item first.');
            return;
        }

        const session = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
        const companyId = window.selectedCompanyId || session.company_id || 1;
        const locId = self.getEl('vil_use_location').checked ? (self.getEl('vil_dd_location').dataset.value || '') : '';
        const usePeriod = self.getEl('vil_use_period').checked;
        const fromDate = usePeriod ? self.getEl('vil_from_date').value : '';
        const toDate = usePeriod ? self.getEl('vil_to_date').value : '';

        let url = `api/inventory_ledgers.php?action=get_ledger&include_meta=1&company_id=${encodeURIComponent(companyId)}&item_id=${encodeURIComponent(itemId)}`;
        if (locId) url += `&location_id=${encodeURIComponent(locId)}`;
        if (fromDate && toDate) url += `&from_date=${encodeURIComponent(fromDate)}&to_date=${encodeURIComponent(toDate)}`;

        try {
            const res = await fetch(url);
            if (res.ok) {
                const payload = await res.json();
                if (payload && Array.isArray(payload.rows)) {
                    self.itemMeta = payload.item_meta || { group: 'Other' };
                    self.ledgerData = payload.rows;
                } else if (Array.isArray(payload)) {
                    self.itemMeta = { group: 'Other' };
                    self.ledgerData = payload;
                } else {
                    self.itemMeta = { group: 'Other' };
                    self.ledgerData = [];
                }
                self.selectedIndex = -1;
                self.renderTable();
            } else {
                alert('Failed to fetch ledger data.');
            }
        } catch (e) {
            console.error('Error fetching ledger:', e);
            alert('Error fetching ledger data.');
        }
    },

    getColumnSpec: function() {
        const grp = (this.itemMeta && this.itemMeta.group) || 'Other';
        if (grp === 'Fittings') {
            return {
                mode: 'Fittings',
                subCols: [
                    { key: 'ctn', label: 'Ctn', width: 52 },
                    { key: 'pcs', label: 'Pcs', width: 56 },
                    { key: 'kg', label: 'Kg', width: 56 }
                ]
            };
        }
        if (grp === 'PVC Pipes') {
            return {
                mode: 'PVC Pipes',
                subCols: [
                    { key: 'pcs', label: 'Pcs', width: 58 },
                    { key: 'kg', label: 'Kg', width: 64 }
                ]
            };
        }
        if (grp === 'Raw Material') {
            return {
                mode: 'Raw Material',
                subCols: [
                    { key: 'bags', label: 'Bags', width: 58 },
                    { key: 'kg', label: 'Kg', width: 66 }
                ]
            };
        }
        return { mode: 'Other', subCols: null };
    },

    renderTable: function() {
        const self = window.ViewInventoryLedgersModule;
        const thead = self.getEl('vil_thead');
        const tbody = self.getEl('vil_tbody');
        const tfoot = self.getEl('vil_tfoot');
        const badge = self.getEl('vil_item_badge');

        const spec = self.getColumnSpec();
        if (badge) {
            if (self.ledgerData.length > 0 && spec.mode !== 'Other') {
                badge.textContent = `${spec.mode} (${self.itemMeta.unit_display || ''})`;
                badge.style.display = 'inline-block';
            } else {
                badge.style.display = 'none';
            }
        }

        const formatDate = (d) => {
            if (!d) return '';
            const p = d.split('-');
            if (p.length === 3) return `${p[2]}-${p[1]}-${p[0].substring(2)}`;
            return d;
        };

        // 1. Build Header
        if (spec.subCols) {
            const sc = spec.subCols;
            const span = sc.length;
            const subHdrCells = (prefix) => sc.map(c => `<th style="width:${c.width}px; text-align:right;">${c.label}</th>`).join('');
            thead.innerHTML = `
                <tr>
                    <th rowspan="2" style="width: 22px;"></th>
                    <th rowspan="2" style="width: 66px; text-align: center;">Date</th>
                    <th rowspan="2" style="width: 62px; text-align: center;">Tran. No.</th>
                    <th rowspan="2" style="width: 145px; text-align: left;">Party Name</th>
                    <th rowspan="2" style="width: 135px; text-align: left;">Description</th>
                    <th colspan="${span}" style="text-align: center;">Qty In</th>
                    <th colspan="${span}" style="text-align: center;">Qty Out</th>
                    <th rowspan="2" style="width: 40px; text-align: center;">Unit</th>
                    <th rowspan="2" style="width: 58px; text-align: right;">Rate</th>
                    <th rowspan="2" style="width: 72px; text-align: right;">Discount</th>
                    <th rowspan="2" style="width: 60px; text-align: right;">Sales Tax</th>
                    <th rowspan="2" style="width: 54px; text-align: right;">Fur. Tax</th>
                    <th rowspan="2" style="width: 88px; text-align: right;">Amt. Incl. Tax</th>
                    <th colspan="${span}" style="text-align: center;">Balance</th>
                </tr>
                <tr class="vil-sub-hdr">
                    ${subHdrCells('in')}
                    ${subHdrCells('out')}
                    ${subHdrCells('bal')}
                </tr>
            `;
        } else {
            thead.innerHTML = `
                <tr>
                    <th style="width: 22px;"></th>
                    <th style="width: 70px; text-align: center;">Date</th>
                    <th style="width: 66px; text-align: center;">Tran. No.</th>
                    <th style="width: 160px; text-align: left;">Party Name</th>
                    <th style="width: auto; text-align: left;">Description</th>
                    <th style="width: 72px; text-align: right;">Qty In</th>
                    <th style="width: 72px; text-align: right;">Qty Out</th>
                    <th style="width: 42px; text-align: center;">Unit</th>
                    <th style="width: 62px; text-align: right;">Rate</th>
                    <th style="width: 74px; text-align: right;">Discount</th>
                    <th style="width: 64px; text-align: right;">Sales Tax</th>
                    <th style="width: 58px; text-align: right;">Fur. Tax</th>
                    <th style="width: 92px; text-align: right;">Amt. Incl. Tax</th>
                    <th style="width: 82px; text-align: right;">Balance Qty</th>
                </tr>
            `;
        }

        const totalColCount = spec.subCols ? (11 + spec.subCols.length * 3) : 14;

        // 2. Build Rows & Totals
        if (self.ledgerData.length === 0) {
            tbody.innerHTML = `<tr><td colspan="${totalColCount}" style="text-align:center; padding:18px; color:#64748b;">Select an item and click Display to view ledger</td></tr>`;
            tfoot.innerHTML = '';
            return;
        }

        if (spec.subCols) {
            const sc = spec.subCols;
            const totIn = { ctn: 0, pcs: 0, kg: 0, bags: 0 };
            const totOut = { ctn: 0, pcs: 0, kg: 0, bags: 0 };
            const bal = { ctn: 0, pcs: 0, kg: 0, bags: 0 };

            const rowsHtml = self.ledgerData.map((row, idx) => {
                sc.forEach(c => {
                    const vIn = parseFloat(row[`in_${c.key}`]) || 0;
                    const vOut = parseFloat(row[`out_${c.key}`]) || 0;
                    totIn[c.key] += vIn;
                    totOut[c.key] += vOut;
                    bal[c.key] += (vIn - vOut);
                });

                const inCells = sc.map(c => `<td style="text-align:right;">${self.formatNumber(row[`in_${c.key}`], false)}</td>`).join('');
                const outCells = sc.map(c => `<td style="text-align:right;">${self.formatNumber(row[`out_${c.key}`], false)}</td>`).join('');
                const balCells = sc.map(c => `<td style="text-align:right; font-weight:700;">${self.formatNumber(bal[c.key], true)}</td>`).join('');

                return `<tr data-idx="${idx}">
                    <td style="text-align:center;"><span class="vil-row-pointer"></span></td>
                    <td style="text-align:center;">${formatDate(row.date)}</td>
                    <td style="text-align:center;">${self.escapeHtml(row.tran_no)}</td>
                    <td title="${self.escapeHtml(row.party_name)}">${self.escapeHtml(row.party_name)}</td>
                    <td title="${self.escapeHtml(row.description)}">${self.escapeHtml(row.description)}</td>
                    ${inCells}
                    ${outCells}
                    <td style="text-align:center;">${self.escapeHtml(row.unit)}</td>
                    <td style="text-align:right;">${self.formatNumber(row.rate, false)}</td>
                    <td style="text-align:right;">${self.formatNumber(row.discount, false)}</td>
                    <td style="text-align:right;">${self.formatNumber(row.sales_tax, false)}</td>
                    <td style="text-align:right;">${self.formatNumber(row.fur_tax, false)}</td>
                    <td style="text-align:right;">${self.formatNumber(row.amount_incl_tax, false)}</td>
                    ${balCells}
                </tr>`;
            });
            tbody.innerHTML = rowsHtml.join('');

            const footIn = sc.map(c => `<td style="text-align:right; background:#fff;">${self.formatNumber(totIn[c.key], true)}</td>`).join('');
            const footOut = sc.map(c => `<td style="text-align:right; background:#fff;">${self.formatNumber(totOut[c.key], true)}</td>`).join('');
            const footBal = sc.map(c => `<td style="text-align:right; background:#fff;">${self.formatNumber(bal[c.key], true)}</td>`).join('');

            tfoot.innerHTML = `
                <tr>
                    <td colspan="5" style="text-align:right; font-style:italic; color:#334155;">Totals</td>
                    ${footIn}
                    ${footOut}
                    <td colspan="5" style="background:transparent;"></td>
                    <td style="text-align:right; font-style:italic; color:#334155;">Balance</td>
                    ${footBal}
                </tr>
            `;
        } else {
            let totQtyIn = 0, totQtyOut = 0, balanceQty = 0;
            const rowsHtml = self.ledgerData.map((row, idx) => {
                const qIn = parseFloat(row.qty_in) || 0;
                const qOut = parseFloat(row.qty_out) || 0;
                totQtyIn += qIn;
                totQtyOut += qOut;
                balanceQty += (qIn - qOut);

                return `<tr data-idx="${idx}">
                    <td style="text-align:center;"><span class="vil-row-pointer"></span></td>
                    <td style="text-align:center;">${formatDate(row.date)}</td>
                    <td style="text-align:center;">${self.escapeHtml(row.tran_no)}</td>
                    <td title="${self.escapeHtml(row.party_name)}">${self.escapeHtml(row.party_name)}</td>
                    <td title="${self.escapeHtml(row.description)}">${self.escapeHtml(row.description)}</td>
                    <td style="text-align:right;">${self.formatNumber(qIn, false)}</td>
                    <td style="text-align:right;">${self.formatNumber(qOut, false)}</td>
                    <td style="text-align:center;">${self.escapeHtml(row.unit)}</td>
                    <td style="text-align:right;">${self.formatNumber(row.rate, false)}</td>
                    <td style="text-align:right;">${self.formatNumber(row.discount, false)}</td>
                    <td style="text-align:right;">${self.formatNumber(row.sales_tax, false)}</td>
                    <td style="text-align:right;">${self.formatNumber(row.fur_tax, false)}</td>
                    <td style="text-align:right;">${self.formatNumber(row.amount_incl_tax, false)}</td>
                    <td style="text-align:right; font-weight:700;">${self.formatNumber(balanceQty, true)}</td>
                </tr>`;
            });
            tbody.innerHTML = rowsHtml.join('');

            tfoot.innerHTML = `
                <tr>
                    <td colspan="5" style="text-align:right; font-style:italic; color:#334155;">Totals</td>
                    <td style="text-align:right; background:#fff;">${self.formatNumber(totQtyIn, true)}</td>
                    <td style="text-align:right; background:#fff;">${self.formatNumber(totQtyOut, true)}</td>
                    <td colspan="5" style="background:transparent;"></td>
                    <td style="text-align:right; font-style:italic; color:#334155;">Balance</td>
                    <td style="text-align:right; background:#fff;">${self.formatNumber(balanceQty, true)}</td>
                </tr>
            `;
        }

        self.updateGridSelection(false);
    },

    updateGridSelection: function(scrollIntoView = false) {
        const self = window.ViewInventoryLedgersModule;
        const tbody = self.getEl('vil_tbody');
        if (!tbody) return;
        tbody.querySelectorAll('tr[data-idx]').forEach((r, idx) => {
            if (idx === self.selectedIndex) {
                r.classList.add('selected');
                if (scrollIntoView) r.scrollIntoView({ block: 'nearest' });
            } else {
                r.classList.remove('selected');
            }
        });
    },

    handleKeydown: function(e) {
        const self = window.ViewInventoryLedgersModule;
        const root = self.getEl('vil_root');
        if (!root || !root.offsetParent || !self.ledgerData || self.ledgerData.length === 0) return;

        if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT' || e.target.tagName === 'TEXTAREA') return;

        const maxIdx = self.ledgerData.length - 1;
        let nextIdx = self.selectedIndex;

        if (e.key === 'ArrowDown' || e.key === 'Down') {
            nextIdx = self.selectedIndex < maxIdx ? self.selectedIndex + 1 : maxIdx;
        } else if (e.key === 'ArrowUp' || e.key === 'Up') {
            nextIdx = self.selectedIndex > 0 ? self.selectedIndex - 1 : 0;
        } else if (e.key === 'PageDown') {
            nextIdx = Math.min(maxIdx, (self.selectedIndex === -1 ? 0 : self.selectedIndex) + 12);
        } else if (e.key === 'PageUp') {
            nextIdx = Math.max(0, (self.selectedIndex === -1 ? 0 : self.selectedIndex) - 12);
        } else if (e.key === 'Home') {
            nextIdx = 0;
        } else if (e.key === 'End') {
            nextIdx = maxIdx;
        } else if (e.key === 'Enter') {
            if (self.selectedIndex >= 0 && self.selectedIndex <= maxIdx) {
                e.preventDefault();
                const row = self.ledgerData[self.selectedIndex];
                self.openVoucher(row.source_type, row.source_sn, row.is_tax, row.source_id);
            }
            return;
        } else {
            return;
        }

        e.preventDefault();
        e.stopPropagation();
        self.selectedIndex = nextIdx;
        self.updateGridSelection(true);
    },

    openVoucher: function(sourceType, sourceSn, isTax, sourceId) {
        if (!sourceType || (!sourceSn && !sourceId)) return;
        isTax = isTax ? 1 : 0;

        let path = '', icon = '', title = '', cb = null;
        if (window.hideAllDropdowns) window.hideAllDropdowns();

        switch (sourceType) {
            case 'SI':
                path = 'Navigation/Sales/sale_invoice.html';
                icon = 'fa-file-invoice';
                title = 'Sale Invoice';
                cb = async () => {
                    if (window.SIModule) {
                        const session = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
                        const companyId = session.company_id || 1;
                        if (window.SIModule.init) await window.SIModule.init();
                        window.SIModule.currentId = sourceId;
                        fetch(`api/sale_invoice.php?action=get_invoice&company_id=${companyId}&id=${sourceId}`)
                            .then(r => r.json()).then(data => {
                                if (data && data.id) window.SIModule.loadInvoiceData(data);
                                else document.getElementById('si_sn').value = sourceSn;
                            }).catch(err => console.error(err));
                    }
                };
                break;
            case 'PI':
                path = 'Navigation/Purchases/purchase_invoice.html';
                icon = 'fa-file-invoice';
                title = 'Purchase Invoice';
                cb = async () => {
                    if (window.PIModule) {
                        const session = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
                        const companyId = session.company_id || 1;
                        if (window.PIModule.init) await window.PIModule.init();
                        window.PIModule.currentId = sourceId;
                        fetch(`api/purchases.php?action=get_invoice&company_id=${companyId}&id=${sourceId}`)
                            .then(r => r.json()).then(data => {
                                if (data && data.id) window.PIModule.loadInvoiceData(data);
                                else document.getElementById('pi_sn').value = sourceSn;
                            }).catch(err => console.error(err));
                    }
                };
                break;
            case 'SR':
                path = 'Navigation/Sales/sale_return.html';
                icon = 'fa-undo';
                title = 'Sale Return';
                cb = async () => {
                    if (window.SRModule) {
                        const session = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
                        const companyId = session.company_id || 1;
                        if (window.SRModule.init) await window.SRModule.init();
                        window.SRModule.currentId = sourceId;
                        fetch(`api/sale_return.php?action=get_return&company_id=${companyId}&id=${sourceId}`)
                            .then(r => r.json()).then(data => {
                                if (data && data.id) window.SRModule.fillForm(data);
                                else document.getElementById('sr_sn').value = sourceSn;
                            }).catch(err => console.error(err));
                    }
                };
                break;
            case 'PR':
                path = 'Navigation/Purchases/purchase_return.html';
                icon = 'fa-undo';
                title = 'Purchase Return';
                cb = async () => {
                    if (window.PRModule) {
                        const session = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
                        const companyId = session.company_id || 1;
                        if (window.PRModule.init) await window.PRModule.init();
                        window.PRModule.currentId = sourceId;
                        fetch(`api/purchases.php?action=get_return&company_id=${companyId}&id=${sourceId}`)
                            .then(r => r.json()).then(data => {
                                if (data && data.id) window.PRModule.loadReturnData(data);
                                else document.getElementById('pr_sn').value = sourceSn;
                            }).catch(err => console.error(err));
                    }
                };
                break;
            case 'PDV':
                path = 'Navigation/Store/production_notes.html';
                icon = 'fa-clipboard-list';
                title = 'Production Notes';
                cb = async () => {
                    if (window.PNModule) {
                        window.PNModule.isInitialized = false;
                        await window.PNModule.init();
                        const res = await fetch(`api/production_notes.php?action=fetch&sn=${sourceSn}`);
                        if (res.ok) {
                            const data = await res.json();
                            if (data && data.id) window.PNModule.fillForm(data);
                            else document.getElementById('pn_sn').value = sourceSn;
                        }
                    }
                };
                break;
            case 'AI':
                path = 'Navigation/Store/add_inventory_adjustments.html';
                icon = 'fa-plus-circle';
                title = 'Add Inventory Adjustment';
                cb = async () => {
                    if (window.AIAModule) {
                        window.AIAModule.isInitialized = false;
                        await window.AIAModule.init();
                        const res = await fetch(`api/add_inventory_adjustments.php?action=fetch&sn=${sourceSn}`);
                        if (res.ok) {
                            const data = await res.json();
                            if (data && data.id) window.AIAModule.fillForm(data);
                            else document.getElementById('aia_sn').value = sourceSn;
                        }
                    }
                };
                break;
            case 'RI':
                path = 'Navigation/Store/reduce_inventory_adjustments.html';
                icon = 'fa-minus-circle';
                title = 'Reduce Inventory Adjustment';
                cb = async () => {
                    if (window.RIAModule) {
                        window.RIAModule.isInitialized = false;
                        await window.RIAModule.init();
                        const res = await fetch(`api/reduce_inventory_adjustments.php?action=fetch&sn=${sourceSn}`);
                        if (res.ok) {
                            const data = await res.json();
                            if (data && data.id) window.RIAModule.fillForm(data);
                            else document.getElementById('ria_sn').value = sourceSn;
                        }
                    }
                };
                break;
            case 'IGP':
                path = 'Navigation/Store/inward_gate_passes.html';
                icon = 'fa-truck-loading';
                title = 'Inward Gate Passes';
                cb = async () => {
                    if (window.IGPModule) {
                        await window.IGPModule.init();
                        window.IGPModule.navigateBySN(sourceSn);
                    }
                };
                break;
            case 'OGP':
                path = 'Navigation/Store/outward_gate_passes.html';
                icon = 'fa-truck';
                title = 'Outward Gate Passes';
                cb = async () => {
                    if (window.OGPModule) {
                        await window.OGPModule.init();
                        window.OGPModule.navigateBySN(sourceSn);
                    }
                };
                break;
            case 'DC':
                path = 'Navigation/Sales/delivery_challan.html';
                icon = 'fa-truck-moving';
                title = 'Delivery Challan';
                cb = async () => {
                    if (window.DCModule) {
                        await window.DCModule.init();
                        window.DCModule.navigateBySN(sourceSn);
                    }
                };
                break;
            case 'MIN':
                path = 'Navigation/Store/material_issue_notes.html';
                icon = 'fa-clipboard-check';
                title = 'Material Issue Notes';
                cb = async () => {
                    if (window.MINModule) {
                        await window.MINModule.init();
                        window.MINModule.navigateBySN(sourceSn);
                    }
                };
                break;
            case 'TR':
                path = 'Navigation/Store/inventory_transfers.html';
                icon = 'fa-exchange-alt';
                title = 'Inventory Transfer';
                cb = async () => {
                    if (window.ITModule) {
                        window.ITModule.isInitialized = false;
                        await window.ITModule.init();
                        const res = await fetch(`api/inventory_transfers.php?action=fetch&sn=${sourceSn}`);
                        if (res.ok) {
                            const data = await res.json();
                            if (data && data.id) window.ITModule.fillForm(data);
                            else document.getElementById('it_sn').value = sourceSn;
                        }
                    }
                };
                break;
            default:
                return;
        }

        if (path && window.openModularPopup) {
            window.openModularPopup(path, icon, title, cb, title, true, true);
        }
    },

    exportExcel: function() {
        const self = window.ViewInventoryLedgersModule;
        if (!self.ledgerData || self.ledgerData.length === 0) {
            alert('No data to export.');
            return;
        }

        const spec = self.getColumnSpec();
        const csvEsc = (v) => `"${String(v == null ? '' : v).replace(/"/g, '""')}"`;

        let headers;
        if (spec.subCols) {
            const sc = spec.subCols;
            headers = [
                'Date', 'Tran. No.', 'Party Name', 'Description',
                ...sc.map(c => `In ${c.label}`),
                ...sc.map(c => `Out ${c.label}`),
                'Unit', 'Rate', 'Discount', 'Sales Tax', 'Fur. Tax', 'Amt. Incl. Tax',
                ...sc.map(c => `Bal ${c.label}`)
            ];
        } else {
            headers = ['Date', 'Tran. No.', 'Party Name', 'Description', 'Qty In', 'Qty Out', 'Unit', 'Rate', 'Discount', 'Sales Tax', 'Fur. Tax', 'Amt. Incl. Tax', 'Balance Qty'];
        }

        const lines = [headers.map(csvEsc).join(',')];

        if (spec.subCols) {
            const sc = spec.subCols;
            const bal = { ctn: 0, pcs: 0, kg: 0, bags: 0 };
            self.ledgerData.forEach(r => {
                sc.forEach(c => {
                    bal[c.key] += (parseFloat(r[`in_${c.key}`]) || 0) - (parseFloat(r[`out_${c.key}`]) || 0);
                });
                lines.push([
                    r.date || '', r.tran_no || '', r.party_name || '', r.description || '',
                    ...sc.map(c => (parseFloat(r[`in_${c.key}`]) || 0).toFixed(2)),
                    ...sc.map(c => (parseFloat(r[`out_${c.key}`]) || 0).toFixed(2)),
                    r.unit || '',
                    (parseFloat(r.rate) || 0).toFixed(2),
                    (parseFloat(r.discount) || 0).toFixed(2),
                    (parseFloat(r.sales_tax) || 0).toFixed(2),
                    (parseFloat(r.fur_tax) || 0).toFixed(2),
                    (parseFloat(r.amount_incl_tax) || 0).toFixed(2),
                    ...sc.map(c => bal[c.key].toFixed(2))
                ].map(csvEsc).join(','));
            });
        } else {
            let bal = 0;
            self.ledgerData.forEach(r => {
                const qIn = parseFloat(r.qty_in) || 0;
                const qOut = parseFloat(r.qty_out) || 0;
                bal += (qIn - qOut);
                lines.push([
                    r.date || '', r.tran_no || '', r.party_name || '', r.description || '',
                    qIn.toFixed(2), qOut.toFixed(2), r.unit || '',
                    (parseFloat(r.rate) || 0).toFixed(2),
                    (parseFloat(r.discount) || 0).toFixed(2),
                    (parseFloat(r.sales_tax) || 0).toFixed(2),
                    (parseFloat(r.fur_tax) || 0).toFixed(2),
                    (parseFloat(r.amount_incl_tax) || 0).toFixed(2),
                    bal.toFixed(2)
                ].map(csvEsc).join(','));
            });
        }

        const itemCode = (self.getEl('vil_item_code')?.value || 'Item').replace(/[^a-zA-Z0-9_-]/g, '_');
        const blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `Inventory_Ledger_${itemCode}_${self.getLocalDateStr()}.csv`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    },

    printLedger: async function() {
        const self = window.ViewInventoryLedgersModule;
        if (!self.ledgerData || self.ledgerData.length === 0) {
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
        } catch (e) { console.error(e); }

        const companyName = companyInfo.name || session.company_name || 'SOFTIFYX TECHNOLOGIES';
        const actualLogo = (typeof window.getCompanyLogo === 'function')
            ? window.getCompanyLogo()
            : ((typeof logoData !== 'undefined' && logoData) ? logoData : 'assets/logos/logo.png');
        const baseUrl = window.location.origin + window.location.pathname.replace(/[^/]*$/, '');

        const itemCode = self.getEl('vil_item_code')?.value || '';
        const itemName = self.getEl('vil_item_name')?.value || '';
        const filterParts = [`Item: ${itemCode} - ${itemName}`];
        if (self.getEl('vil_use_location')?.checked) {
            filterParts.push(`Location: ${self.getEl('vil_dd_location')?.querySelector('.vil-dd-trigger')?.textContent || ''}`);
        }
        if (self.getEl('vil_use_period')?.checked) {
            filterParts.push(`Period: ${self.getEl('vil_from_date').value} to ${self.getEl('vil_to_date').value}`);
        }

        const tblClone = self.getEl('vil_table').cloneNode(true);
        tblClone.querySelectorAll('thead tr:first-child th:first-child, tbody tr td:first-child').forEach(el => el.remove());
        const tfootFirst = tblClone.querySelector('tfoot tr td:first-child');
        if (tfootFirst && tfootFirst.hasAttribute('colspan')) {
            tfootFirst.setAttribute('colspan', String(Math.max(1, parseInt(tfootFirst.getAttribute('colspan'), 10) - 1)));
        }
        tblClone.querySelectorAll('*').forEach(el => {
            if (el.style.width) el.style.width = '';
            el.classList.remove('selected');
        });

        const printContent = `<!DOCTYPE html>
        <html>
        <head>
            <title>Inventory Ledger - ${self.escapeHtml(itemCode)}</title>
            <base href="${baseUrl}">
            <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/5.15.4/css/all.min.css">
            <style>
                @page { margin: 0; size: A4 landscape; }
                body { font-family: 'Segoe UI', Arial, sans-serif; font-size: 8.5px; color: #000; margin: 7mm; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
                .header-area { display: flex; justify-content: space-between; border-bottom: 2px solid ${themeColor}; padding-bottom: 7px; margin-bottom: 8px; }
                .logo-box { width: 65px; height: 65px; display: flex; align-items: center; justify-content: center; }
                .logo-box img { max-width: 100%; max-height: 100%; object-fit: contain; }
                .company-info { flex: 1; padding-left: 12px; display: flex; flex-direction: column; justify-content: center; }
                .company-name { color: ${themeColor}; font-size: 16px; font-weight: bold; margin: 0 0 4px 0; text-transform: uppercase; }
                .company-contacts { font-size: 8.5px; line-height: 1.45; }
                .company-contacts i { color: ${themeColor}; width: 12px; text-align: center; margin-right: 3px; }
                .invoice-badge-area { text-align: right; min-width: 160px; display: flex; flex-direction: column; align-items: flex-end; justify-content: center; }
                .invoice-title { color: ${themeColor}; font-size: 12px; font-weight: bold; text-transform: uppercase; }
                table { width: 100%; border-collapse: collapse; font-size: 8.5px; }
                th, td { border: 1px solid #cbd5e1; padding: 2px 3px; }
                th { background: ${themeColor}; color: #fff; font-weight: bold; text-transform: uppercase; }
                tfoot td { background: #f1f5f9; font-weight: bold; }
                .vil-row-pointer { display: none !important; }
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
                    <div class="invoice-title">Inventory Ledger</div>
                </div>
            </div>
            <div style="margin-bottom:7px; font-weight:bold; font-size:9.5px; color:#334155;">${self.escapeHtml(filterParts.join(' | '))}</div>
            ${tblClone.outerHTML}
            <div style="display:flex; justify-content:space-between; color:#64748b; font-size:8.5px; margin-top:10px; font-style:italic;">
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

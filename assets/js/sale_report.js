window.SaleReportModule = {
    reportData: [],
    selectedIndex: -1,
    customers: [],
    _ddRebuildMap: {},

    escapeHtml: function(str) {
        if (str === null || str === undefined) return '';
        return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    },

    init: async function() {
        const self = window.SaleReportModule;
        self.selectedIndex = -1;

        // Date initialization (YYYY-MM-DD local)
        const now = new Date();
        const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
        const df = document.getElementById('sr_date_from');
        const dt = document.getElementById('sr_date_to');
        if (df) df.value = today;
        if (dt) dt.value = today;

        self.enhanceSelects();
        self.setupFilters();
        self.bindEvents();
        await self.loadLookups();
    },

    enhanceSelects: function() {
        const self = window.SaleReportModule;
        if (!document.body.dataset.srDdDocBound) {
            document.body.dataset.srDdDocBound = '1';
            document.addEventListener('click', (e) => {
                if (!e.target.closest('.sr-dd')) {
                    document.querySelectorAll('#sr_root .sr-dd.open').forEach(dd => dd.classList.remove('open'));
                }
            });
        }

        ['sr_cust_type', 'sr_main_region', 'sr_sub_region', 'sr_sector', 'sr_dept', 'sr_emp'].forEach(selId => {
            const selectEl = document.getElementById(selId);
            if (!selectEl || selectEl.dataset.srEnhanced === '1') return;
            selectEl.dataset.srEnhanced = '1';

            const dd = document.createElement('div');
            dd.className = 'sr-dd' + (selectEl.disabled ? ' disabled' : '');

            const trigger = document.createElement('div');
            trigger.className = 'sr-dd-trigger';
            trigger.tabIndex = selectEl.disabled ? -1 : 0;

            const textSpan = document.createElement('span');
            textSpan.className = 'sr-dd-text';

            const arrow = document.createElement('i');
            arrow.className = 'fas fa-chevron-down sr-dd-arrow';

            trigger.appendChild(textSpan);
            trigger.appendChild(arrow);

            const menu = document.createElement('div');
            menu.className = 'sr-dd-menu';

            const searchWrap = document.createElement('div');
            searchWrap.className = 'sr-dd-search-wrap';
            const searchInput = document.createElement('input');
            searchInput.type = 'text';
            searchInput.className = 'sr-dd-search';
            searchInput.placeholder = 'Search...';
            searchWrap.appendChild(searchInput);

            const list = document.createElement('div');
            list.className = 'sr-dd-list';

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
                    item.className = 'sr-dd-option' + (opt.value === selectEl.value ? ' selected' : '');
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
                textSpan.textContent = selectedOpt ? selectedOpt.textContent : '';

                if (!syncOnly) {
                    renderList(searchInput.value);
                } else {
                    list.querySelectorAll('.sr-dd-option').forEach(o => {
                        o.classList.toggle('selected', o.dataset.value === selectEl.value);
                    });
                }
            };

            self._ddRebuildMap[selId] = syncUI;
            selectEl.addEventListener('change', () => syncUI(true));

            searchInput.addEventListener('click', e => e.stopPropagation());
            searchInput.addEventListener('input', () => renderList(searchInput.value));
            searchInput.addEventListener('keydown', (e) => {
                const opts = Array.from(list.querySelectorAll('.sr-dd-option'));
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
                document.querySelectorAll('#sr_root .sr-dd.open').forEach(o => o.classList.remove('open'));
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
        });
    },

    setupFilters: function() {
        const self = window.SaleReportModule;
        const toggleFilter = (chkId, inputs) => {
            const chk = document.getElementById(chkId);
            if (!chk) return;
            chk.addEventListener('change', () => {
                inputs.forEach(id => {
                    const el = document.getElementById(id);
                    if (el) {
                        el.disabled = !chk.checked;
                        if(!chk.checked) el.value = '';
                        if (typeof self._ddRebuildMap[id] === 'function') self._ddRebuildMap[id](true);
                    }
                });
            });
        };

        toggleFilter('sr_use_cust_type', ['sr_cust_type']);
        toggleFilter('sr_use_customer', ['sr_customer_code', 'sr_customer_name']);
        toggleFilter('sr_use_main_region', ['sr_main_region']);
        toggleFilter('sr_use_sub_region', ['sr_sub_region']);
        toggleFilter('sr_use_sector', ['sr_sector']);
        toggleFilter('sr_use_dept', ['sr_dept']);
        toggleFilter('sr_use_emp', ['sr_emp']);
        toggleFilter('sr_use_date', ['sr_date_from', 'sr_date_to']);
    },

    bindEvents: function() {
        const self = window.SaleReportModule;
        document.getElementById('sr_btn_display').onclick = self.fetchReport;
        document.getElementById('sr_btn_print').onclick = self.printReport;
        document.getElementById('sr_btn_excel').onclick = self.exportExcel;

        document.querySelectorAll('input[name="sr_inv_type"]').forEach(r => {
            r.addEventListener('change', () => self.fetchReport());
        });

        // Keyboard navigation across #sr_root
        const root = document.getElementById('sr_root');
        if (root && !root.dataset.keyNavBound) {
            root.dataset.keyNavBound = '1';
            let lastKeyTime = 0;
            root.addEventListener('keydown', (e) => {
                if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp' && e.key !== 'Enter') return;
                const active = document.activeElement;
                if (active && (['INPUT', 'TEXTAREA', 'SELECT'].includes(active.tagName) || active.closest('.sr-dd.open'))) return;
                if (document.querySelector('#sr_root .sr-dd.open')) return;
                const suggest = document.getElementById('sr_customer_suggest');
                if (suggest && suggest.style.display === 'block') return;
                if (e.key === 'Enter' && active && active.tagName === 'BUTTON') return;

                const tbody = document.getElementById('sr_tbody');
                const rows = tbody ? Array.from(tbody.querySelectorAll('tr[data-idx]')) : [];
                if (!rows.length) return;

                e.preventDefault();
                e.stopImmediatePropagation();
                const now = Date.now();
                if (now - lastKeyTime < 45) return;
                lastKeyTime = now;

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
                } else if (e.key === 'Enter' && self.selectedIndex >= 0) {
                    rows[self.selectedIndex]?.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
                }
            }, true);
        }

        // Suggest box events handled by setupCustomerSearch
        document.addEventListener('click', (e) => {
            if (!e.target.closest('#sr_use_customer') && e.target.id !== 'sr_customer_code' && e.target.id !== 'sr_customer_name' && !e.target.closest('#sr_customer_suggest')) {
                document.getElementById('sr_customer_suggest').style.display = 'none';
            }
        });
    },

    loadLookups: async function() {
        const self = window.SaleReportModule;
        const session = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
        const companyId = window.selectedCompanyId || session.company_id || 1;

        // Load customers + all dropdowns in parallel
        const loadOptions = async (url, elId, valField, textField) => {
            try {
                const r = await fetch(url);
                if (r.ok) {
                    const d = await r.json();
                    const el = document.getElementById(elId);
                    if (el && Array.isArray(d)) {
                        const firstOpt = el.options[0] ? el.options[0].outerHTML : '<option value="">--Select--</option>';
                        el.innerHTML = firstOpt + d.map(item => `<option value="${self.escapeHtml(item[valField])}">${self.escapeHtml(item[textField])}</option>`).join('');
                        if (typeof self._ddRebuildMap[elId] === 'function') self._ddRebuildMap[elId](false);
                    }
                }
            } catch(e){}
        };

        try {
            const custPromise = fetch(`api/maintain.php?action=get_all_customers&company_id=${companyId}`)
                .then(res => res.ok ? res.json() : [])
                .then(data => { if (Array.isArray(data)) self.customers = data; })
                .catch(e => console.error('Error fetching customers:', e));

            await Promise.all([
                custPromise,
                loadOptions(`api/maintain.php?action=get_customer_types&company_id=${companyId}`, 'sr_cust_type', 'id', 'name'),
                loadOptions(`api/maintain.php?action=get_regions&company_id=${companyId}`, 'sr_main_region', 'id', 'name'),
                loadOptions(`api/maintain.php?action=get_sectors&company_id=${companyId}`, 'sr_sector', 'id', 'name'),
                loadOptions(`api/maintain.php?action=get_departments&company_id=${companyId}`, 'sr_dept', 'id', 'name'),
                loadOptions(`api/maintain.php?action=get_employees&company_id=${companyId}`, 'sr_emp', 'id', 'name')
            ]);

            self.setupCustomerSearch();

            // Handle sub-region loading when region changes
            const regionSelect = document.getElementById('sr_main_region');
            const subRegionSelect = document.getElementById('sr_sub_region');
            if (regionSelect && subRegionSelect && !regionSelect.dataset.subBound) {
                regionSelect.dataset.subBound = '1';
                regionSelect.addEventListener('change', async () => {
                    subRegionSelect.innerHTML = '<option value="">Select Sub Region...</option>';
                    if (typeof self._ddRebuildMap['sr_sub_region'] === 'function') self._ddRebuildMap['sr_sub_region'](false);
                    if (regionSelect.value) {
                        await loadOptions(`api/maintain.php?action=get_sub_regions&region_id=${regionSelect.value}`, 'sr_sub_region', 'id', 'name');
                    }
                });
            }
        } catch (e) {
            console.error('Error loading lookups', e);
        }
    },

    setupCustomerSearch: function() {
        const self = window.SaleReportModule;
        const codeInput = document.getElementById('sr_customer_code');
        const nameInput = document.getElementById('sr_customer_name');
        const suggest = document.getElementById('sr_customer_suggest');
        const hiddenInput = document.getElementById('sr_customer_id');
        
        if (!codeInput || !nameInput || !suggest || !hiddenInput) return;

        let suggestIndex = -1;

        const handleSearch = (val) => {
            if (!val || val.length < 1) { suggest.style.display = 'none'; return; }
            val = val.toLowerCase();
            
            const filtered = self.customers.filter(item => {
                const code = String(item.code || '').toLowerCase();
                const name = String(item.name || '').toLowerCase();
                return code.includes(val) || name.includes(val);
            }).slice(0, 20); // limit to 20

            if (filtered.length > 0) {
                suggestIndex = -1;
                suggest.innerHTML = filtered.map((item, idx) => {
                    const code = item.code || '';
                    const name = item.name || '';
                    const safeCode = String(code).replace(/"/g, '&quot;').replace(/'/g, '\\\'');
                    const safeName = String(name).replace(/"/g, '&quot;').replace(/'/g, '\\\'');
                    return `
                    <div style="padding: 6px 10px; cursor: pointer; font-size: 11px; border-bottom: 1px solid #eee; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; color: #333; background: #fff;" 
                         onmouseover="this.style.background = 'var(--theme-primary, #1F4E79)'; this.style.color='#fff';" 
                         onmouseout="if(!this.classList.contains('active')){ this.style.background='#fff'; this.style.color='#333'; }"
                         onclick="window.SaleReportModule.selectCustomer(${item.id}, '${safeCode}', '${safeName}')">
                         <b>${code}</b> &nbsp; ${name}
                    </div>`;
                }).join('');
                suggest.style.display = 'block';
            } else {
                suggest.style.display = 'none';
            }
        };

        const onInput = (e) => {
            hiddenInput.value = ''; // clear selection when typing
            handleSearch(e.target.value.trim());
        };
        codeInput.addEventListener('input', onInput);
        nameInput.addEventListener('input', onInput);

        codeInput.addEventListener('focus', function() { this.select(); handleSearch(this.value.trim()); });
        nameInput.addEventListener('focus', function() { this.select(); handleSearch(this.value.trim()); });

        const updateHighlight = (items) => {
            items.forEach((item, idx) => {
                if (idx === suggestIndex) {
                    item.classList.add('active');
                    item.style.background = 'var(--theme-primary, #1F4E79)';
                    item.style.color = '#fff';
                    item.scrollIntoView({ block: 'nearest' });
                } else {
                    item.classList.remove('active');
                    item.style.background = '#fff';
                    item.style.color = '#333';
                }
            });
        };

        const onKeydown = (e) => {
            if (suggest.style.display === 'block') {
                const items = suggest.querySelectorAll('div');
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
                }
            }
        };

        codeInput.addEventListener('keydown', onKeydown);
        nameInput.addEventListener('keydown', onKeydown);
    },

    selectCustomer: function(id, code, name) {
        document.getElementById('sr_customer_id').value = id;
        document.getElementById('sr_customer_code').value = code;
        document.getElementById('sr_customer_name').value = name;
        document.getElementById('sr_customer_suggest').style.display = 'none';
    },

    fetchReport: async function() {
        const self = window.SaleReportModule;
        const session = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
        const companyId = window.selectedCompanyId || session.company_id || 1;
        
        let url = `api/sale_report.php?action=get_data&company_id=${companyId}`;
        
        // Radio filter
        const invType = document.querySelector('input[name="sr_inv_type"]:checked').value;
        url += `&invoice_type_filter=${invType}`;

        if (document.getElementById('sr_use_cust_type')?.checked) {
            const ct = document.getElementById('sr_cust_type').value;
            if (ct) url += `&customer_type_id=${encodeURIComponent(ct)}`;
        }
        if (document.getElementById('sr_use_customer').checked) {
            const custId = document.getElementById('sr_customer_id').value;
            if (!custId) { alert("Please select a valid Customer."); return; }
            url += `&customer_coa_id=${custId}`;
        }
        if (document.getElementById('sr_use_main_region')?.checked) {
            const mr = document.getElementById('sr_main_region').value;
            if (mr) url += `&main_region_id=${encodeURIComponent(mr)}`;
        }
        if (document.getElementById('sr_use_sub_region')?.checked) {
            const sr = document.getElementById('sr_sub_region').value;
            if (sr) url += `&sub_region_id=${encodeURIComponent(sr)}`;
        }
        if (document.getElementById('sr_use_sector')?.checked) {
            const sec = document.getElementById('sr_sector').value;
            if (sec) url += `&business_sector_id=${encodeURIComponent(sec)}`;
        }
        if (document.getElementById('sr_use_dept')?.checked) {
            const dp = document.getElementById('sr_dept').value;
            if (dp) url += `&department_id=${encodeURIComponent(dp)}`;
        }
        if (document.getElementById('sr_use_emp')?.checked) {
            const em = document.getElementById('sr_emp').value;
            if (em) url += `&employee_id=${encodeURIComponent(em)}`;
        }

        if (document.getElementById('sr_use_date').checked) {
            const fd = document.getElementById('sr_date_from').value;
            const td = document.getElementById('sr_date_to').value;
            if(!fd || !td) { alert("Please enter valid dates."); return; }
            url += `&from_date=${fd}&to_date=${td}`;
        }

        url += `&_t=${Date.now()}`;

        try {
            const res = await fetch(url, { cache: 'no-store' });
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

    toggleFilterBox: function() {
        const grid = document.getElementById('sr_filter_grid');
        const btn = document.getElementById('sr_toggle_filters_btn');
        if (!grid || !btn) return;
        const isHidden = (grid.style.display === 'none');
        grid.style.display = isHidden ? '' : 'none';
        btn.innerHTML = isHidden
            ? '<i class="fas fa-chevron-up"></i> Hide Filters'
            : '<i class="fas fa-chevron-down"></i> Show Filters';
    },

    toggleGroup: function(groupKey) {
        const tbody = document.getElementById('sr_tbody');
        if (!tbody) return;
        const hdr = tbody.querySelector(`tr.sr-group-row[data-group-key="${CSS.escape(groupKey)}"]`);
        if (!hdr) return;
        const isCollapsed = hdr.dataset.collapsed === '1';
        const nextCollapsed = !isCollapsed;
        hdr.dataset.collapsed = nextCollapsed ? '1' : '0';
        const icon = hdr.querySelector('.sr-grp-icon');
        if (icon) icon.className = `fas ${nextCollapsed ? 'fa-chevron-right' : 'fa-chevron-down'} sr-grp-icon`;
        tbody.querySelectorAll(`tr[data-parent-group="${CSS.escape(groupKey)}"]`).forEach(r => {
            r.style.display = nextCollapsed ? 'none' : '';
        });
    },

    toggleAllGroups: function(expand) {
        const tbody = document.getElementById('sr_tbody');
        if (!tbody) return;
        tbody.querySelectorAll('tr.sr-group-row').forEach(hdr => {
            hdr.dataset.collapsed = expand ? '0' : '1';
            const icon = hdr.querySelector('.sr-grp-icon');
            if (icon) icon.className = `fas ${expand ? 'fa-chevron-down' : 'fa-chevron-right'} sr-grp-icon`;
        });
        tbody.querySelectorAll('tr[data-parent-group]').forEach(r => {
            r.style.display = expand ? '' : 'none';
        });
    },

    renderMainGrid: function() {
        const self = window.SaleReportModule;
        const tbody = document.getElementById('sr_tbody');
        tbody.innerHTML = '';

        const groupBy = document.getElementById('sr_group_by')?.value || 'none';
        const quickQ = (document.getElementById('sr_quick_search')?.value || '').trim().toLowerCase();
        const btnExp = document.getElementById('sr_btn_expand_all');
        const btnCol = document.getElementById('sr_btn_collapse_all');
        if (btnExp) btnExp.style.display = (groupBy !== 'none') ? 'inline-block' : 'none';
        if (btnCol) btnCol.style.display = (groupBy !== 'none') ? 'inline-block' : 'none';

        const fmt = (v) => v.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2});
        const fmtDispDate = (d) => {
            if (!d) return '';
            const parts = d.split('-');
            return parts.length === 3 ? `${parts[2]}-${parts[1]}-${parts[0].substring(2)}` : d;
        };

        let tAmt = 0, tDisc = 0, tExcl = 0, tStax = 0, tFtax = 0, tCarr = 0, tIncl = 0;
        let visibleCount = 0;
        const filteredRows = [];

        for (let idx = 0; idx < self.reportData.length; idx++) {
            const row = self.reportData[idx];
            const prefix = row.is_tax_invoice == 1 ? 'STI' : 'SV';
            const invNoDisp = `${prefix} ${row.invoice_no}`;
            const custRaw = String(row.customer_name || '');
            if (quickQ && !invNoDisp.toLowerCase().includes(quickQ) && !custRaw.toLowerCase().includes(quickQ)) {
                continue;
            }
            filteredRows.push({ idx, row, invNoDisp, custRaw });
        }

        const buildItemRowHtml = (item, parentGrpAttr = '') => {
            const { idx, row, invNoDisp, custRaw } = item;
            const amt = parseFloat(row.amount || 0);
            const disc = parseFloat(row.discount || 0);
            const excl = parseFloat(row.amount_excl_tax || 0);
            const stax = parseFloat(row.sales_tax || 0);
            const ftax = parseFloat(row.further_tax || 0);
            const carr = parseFloat(row.carriage_fr || 0);
            const incl = parseFloat(row.amount_incl_tax || 0);

            tAmt += amt; tDisc += disc; tExcl += excl; tStax += stax; tFtax += ftax; tCarr += carr; tIncl += incl;
            visibleCount++;

            const dispDate = fmtDispDate(row.date || '');
            const custName = self.escapeHtml(custRaw);
            const fbrBtn = row.fbr_serial_no
                ? ` <button type="button" class="sr-fbr-open-btn" data-fbr-sn="${self.escapeHtml(row.fbr_serial_no)}" title="Open FBR Digital Invoice #${self.escapeHtml(row.fbr_serial_no)}" style="background:#0284c7; color:#fff; border:none; border-radius:3px; padding:1px 5px; font-size:9.5px; font-weight:700; cursor:pointer; margin-left:4px;">FBR</button>`
                : '';

            return `<tr data-idx="${idx}" ${parentGrpAttr}>
                <td style="width: 25px; text-align:center;"></td>
                <td style="width: 145px; text-align: center;">${self.escapeHtml(invNoDisp)}${fbrBtn}</td>
                <td style="width: 65px; text-align: center;">${self.escapeHtml(dispDate)}</td>
                <td title="${custName}">${custName}</td>
                <td style="width: 100px; text-align: right;">${fmt(amt)}</td>
                <td style="width: 88px; text-align: right;">${fmt(disc)}</td>
                <td style="width: 105px; text-align: right;">${fmt(excl)}</td>
                <td style="width: 75px; text-align: right;">${fmt(stax)}</td>
                <td style="width: 75px; text-align: right;">${fmt(ftax)}</td>
                <td style="width: 75px; text-align: right;">${fmt(carr)}</td>
                <td style="width: 105px; text-align: right;">${fmt(incl)}</td>
            </tr>`;
        };

        if (groupBy === 'none') {
            tbody.innerHTML = filteredRows.map(it => buildItemRowHtml(it)).join('');
        } else {
            const groups = new Map();
            filteredRows.forEach(it => {
                let key = '';
                if (groupBy === 'customer') key = it.custRaw || 'Walk-in / Unknown';
                else if (groupBy === 'date') key = fmtDispDate(it.row.date || '') || 'No Date';
                else if (groupBy === 'type') key = (it.row.is_tax_invoice == 1) ? 'Sales Tax Invoices (STI)' : 'Non-Tax / POS / Service (SV)';
                if (!groups.has(key)) groups.set(key, []);
                groups.get(key).push(it);
            });

            const outHtml = [];
            groups.forEach((items, key) => {
                let gAmt = 0, gDisc = 0, gExcl = 0, gStax = 0, gFtax = 0, gCarr = 0, gIncl = 0;
                const childHtml = items.map(it => {
                    gAmt += parseFloat(it.row.amount || 0);
                    gDisc += parseFloat(it.row.discount || 0);
                    gExcl += parseFloat(it.row.amount_excl_tax || 0);
                    gStax += parseFloat(it.row.sales_tax || 0);
                    gFtax += parseFloat(it.row.further_tax || 0);
                    gCarr += parseFloat(it.row.carriage_fr || 0);
                    gIncl += parseFloat(it.row.amount_incl_tax || 0);
                    return buildItemRowHtml(it, `data-parent-group="${self.escapeHtml(key)}"`);
                }).join('');

                outHtml.push(`
                    <tr class="sr-group-row" data-group-key="${self.escapeHtml(key)}" data-collapsed="0" onclick="window.SaleReportModule.toggleGroup(this.dataset.groupKey)">
                        <td style="width: 25px; text-align:center;"><i class="fas fa-chevron-down sr-grp-icon" style="font-size:10px; color:var(--theme-primary,#1F4E79);"></i></td>
                        <td colspan="3" style="padding:5px 8px;">${self.escapeHtml(key)} <span style="background:#dbeafe; color:#1e40af; font-size:10px; padding:1px 6px; border-radius:10px; margin-left:6px;">${items.length} Inv</span></td>
                        <td style="width: 100px; text-align: right;">${fmt(gAmt)}</td>
                        <td style="width: 88px; text-align: right;">${fmt(gDisc)}</td>
                        <td style="width: 105px; text-align: right;">${fmt(gExcl)}</td>
                        <td style="width: 75px; text-align: right;">${fmt(gStax)}</td>
                        <td style="width: 75px; text-align: right;">${fmt(gFtax)}</td>
                        <td style="width: 75px; text-align: right;">${fmt(gCarr)}</td>
                        <td style="width: 105px; text-align: right;">${fmt(gIncl)}</td>
                    </tr>
                    ${childHtml}
                `);
            });
            tbody.innerHTML = outHtml.join('');
        }

        const openFbrDigitalInvoice = (fbrSn) => {
            if (!fbrSn || !window.openModularPopup) return;
            window.openModularPopup('Navigation/DigitalInvoicing/digital_invoice.html', 'fa-file-invoice', 'FBR Digital Invoice', () => {
                if (window.DigitalInvoiceModule && typeof window.DigitalInvoiceModule.onSerialNoChange === 'function') {
                    const sInput = document.getElementById('di_serial_no');
                    if (sInput) {
                        sInput.value = fbrSn;
                        window.DigitalInvoiceModule.onSerialNoChange();
                    }
                }
            }, 'FBR Digital Invoice', true, true);
        };

        if (!tbody.dataset.delegatedBound) {
            tbody.dataset.delegatedBound = '1';
            tbody.addEventListener('click', (e) => {
                const fbrBtn = e.target.closest('.sr-fbr-open-btn');
                if (fbrBtn) {
                    e.stopPropagation();
                    openFbrDigitalInvoice(fbrBtn.dataset.fbrSn);
                    return;
                }
                const tr = e.target.closest('tr[data-idx]');
                if (!tr) return;
                self.selectedIndex = parseInt(tr.dataset.idx, 10);
                self.updateGridSelection();
            });
            tbody.addEventListener('dblclick', (e) => {
                const tr = e.target.closest('tr[data-idx]');
                if (!tr) return;
                const idx = parseInt(tr.dataset.idx, 10);
                const row = self.reportData[idx];
                if (!row || !window.openModularPopup) return;
                if (row.fbr_serial_no) {
                    openFbrDigitalInvoice(row.fbr_serial_no);
                    return;
                }
                const isPosInv = String(row.invoice_no || '').toUpperCase().includes('POS');
                if (isPosInv && row.invoice_id) {
                    window.editingPosInvoiceId = row.invoice_id;
                    openModularPopup('Navigation/POS/pos_sale.html', 'fa-cash-register', 'POS Sale', null, 'POS Sale', true, true);
                    return;
                }
                openModularPopup('Navigation/Sales/sale_invoice.html', 'fa-file-invoice-dollar', 'Sale Invoice', () => {
                    if (window.SIModule) {
                        window.SIModule.init(true).then(() => {
                            window.SIModule.isTaxMode = (row.is_tax_invoice == 1);
                            const taxCheck = document.getElementById('si_is_tax');
                            if (taxCheck) taxCheck.checked = window.SIModule.isTaxMode;
                            window.SIModule.toggleTaxMode(false);
                            document.getElementById('si_sn').value = row.invoice_no;

                            const session = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
                            const companyId = window.selectedCompanyId || session.company_id || 1;
                            const invQuery = row.invoice_id
                                ? `id=${encodeURIComponent(row.invoice_id)}`
                                : `serial_no=${encodeURIComponent(row.invoice_no)}&is_tax=${row.is_tax_invoice}`;

                            fetch(`api/sale_invoice.php?action=get_invoice&company_id=${companyId}&${invQuery}`)
                            .then(r => r.json())
                            .then(d => { if(d && d.id) window.SIModule.loadInvoiceData(d); });
                        });
                    }
                }, 'Sale Invoice', true, true);
            });
        }

        document.getElementById('sr_tot_amount').innerText = fmt(tAmt);
        document.getElementById('sr_tot_discount').innerText = fmt(tDisc);
        document.getElementById('sr_tot_excl').innerText = fmt(tExcl);
        document.getElementById('sr_tot_stax').innerText = fmt(tStax);
        document.getElementById('sr_tot_ftax').innerText = fmt(tFtax);
        document.getElementById('sr_tot_carr').innerText = fmt(tCarr);
        document.getElementById('sr_tot_incl').innerText = fmt(tIncl);

        const kpiCnt = document.getElementById('sr_kpi_cnt');
        const kpiExcl = document.getElementById('sr_kpi_excl');
        const kpiStax = document.getElementById('sr_kpi_stax');
        const kpiIncl = document.getElementById('sr_kpi_incl');
        if (kpiCnt) kpiCnt.textContent = String(visibleCount);
        if (kpiExcl) kpiExcl.textContent = fmt(tExcl);
        if (kpiStax) kpiStax.textContent = fmt(tStax);
        if (kpiIncl) kpiIncl.textContent = fmt(tIncl);
    },

    updateGridSelection: function() {
        const self = window.SaleReportModule;
        const tbody = document.getElementById('sr_tbody');
        const rows = tbody.querySelectorAll('tr[data-idx]');
        rows.forEach((r) => {
            if (parseInt(r.dataset.idx, 10) === self.selectedIndex) {
                r.classList.add('selected');
                r.cells[0].innerHTML = '<div class="sr-row-pointer"></div>';
            } else {
                r.classList.remove('selected');
                r.cells[0].innerHTML = '';
            }
        });
    },

    printReport: async function() {
        const self = window.SaleReportModule;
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
        } catch(e) { console.error('Could not fetch company info:', e); }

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

        const invType = document.querySelector('input[name="sr_inv_type"]:checked')?.value || 'all';
        let subTitle = 'Sale Summary';
        if (invType === 'tax') subTitle = 'Sale Summary (Sales Tax Invoices)';
        else if (invType === 'non_tax') subTitle = 'Sale Summary (Sale Invoices - Non Tax)';
        else if (invType === 'pos') subTitle = 'Sale Summary (POS Sales)';
        else subTitle = 'Sale Summary (All Sales)';

        let html = `
            <html>
            <head>
                <title>${subTitle}</title>
                <style>
                    body { font-family: Arial, sans-serif; font-size: 11px; margin: 20px; }
                    @page { size: landscape; margin: 10mm; }
                    .hdr { display: flex; align-items: center; justify-content: space-between; margin-bottom: 10px; padding-bottom: 5px; border-bottom: 2px solid #000; }
                    .hdr-left { width: 100px; text-align: left; }
                    .hdr-center { flex: 1; text-align: center; }
                    .hdr-right { width: 100px; text-align: right; }
                    .hdr h1 { margin: 0; font-size: 16px; }
                    .hdr h2 { margin: 4px 0 0; font-size: 13px; color: #555; }
                    table { width: 100%; border-collapse: collapse; margin-top: 10px; }
                    th, td { border: 1px solid #000; padding: 4px; text-align: center; white-space: nowrap; }
                    th { background-color: #f0f0f0; font-size: 10px; }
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
                        <h2>${subTitle}</h2>
                    </div>
                    <div class="hdr-right"></div>
                </div>
                
                <table>
                    <thead>
                        <tr>
                            <th style="width: 8%;">Invoice No.</th>
                            <th style="width: 8%;">Date</th>
                            <th class="text-left" style="width: 20%;">Customer</th>
                            <th class="text-right" style="width: 9%;">Amount</th>
                            <th class="text-right" style="width: 9%;">Discount</th>
                            <th class="text-right" style="width: 10%;">Amount Excl. Tax</th>
                            <th class="text-right" style="width: 9%;">Sales Tax</th>
                            <th class="text-right" style="width: 9%;">Further Tax</th>
                            <th class="text-right" style="width: 9%;">Carriage / Fr.</th>
                            <th class="text-right" style="width: 9%;">Amount Incl. Tax</th>
                        </tr>
                    </thead>
                    <tbody>
        `;

        let tAmt = 0, tDisc = 0, tExcl = 0, tStax = 0, tFtax = 0, tCarr = 0, tIncl = 0;

        const fmt = (v) => v.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2});

        self.reportData.forEach(row => {
            const amt = parseFloat(row.amount || 0);
            const disc = parseFloat(row.discount || 0);
            const excl = parseFloat(row.amount_excl_tax || 0);
            const stax = parseFloat(row.sales_tax || 0);
            const ftax = parseFloat(row.further_tax || 0);
            const carr = parseFloat(row.carriage_fr || 0);
            const incl = parseFloat(row.amount_incl_tax || 0);

            let dispDate = row.date || '';
            if (dispDate) {
                const parts = dispDate.split('-');
                if (parts.length === 3) {
                    dispDate = `${parts[2]}-${parts[1]}-${parts[0].substring(2)}`;
                }
            }

            const prefix = row.is_tax_invoice == 1 ? 'STI' : 'SV';
            const invNoDisp = `${prefix} ${row.invoice_no}`;

            html += `
                <tr>
                    <td>${invNoDisp}</td>
                    <td>${dispDate}</td>
                    <td class="text-left">${row.customer_name || ''}</td>
                    <td class="text-right">${fmt(amt)}</td>
                    <td class="text-right">${fmt(disc)}</td>
                    <td class="text-right">${fmt(excl)}</td>
                    <td class="text-right">${fmt(stax)}</td>
                    <td class="text-right">${fmt(ftax)}</td>
                    <td class="text-right">${fmt(carr)}</td>
                    <td class="text-right">${fmt(incl)}</td>
                </tr>
            `;
            tAmt += amt;
            tDisc += disc;
            tExcl += excl;
            tStax += stax;
            tFtax += ftax;
            tCarr += carr;
            tIncl += incl;
        });

        html += `
                    </tbody>
                    <tfoot>
                        <tr class="tot-row">
                            <td colspan="3" class="text-right">Totals</td>
                            <td class="text-right">${fmt(tAmt)}</td>
                            <td class="text-right">${fmt(tDisc)}</td>
                            <td class="text-right">${fmt(tExcl)}</td>
                            <td class="text-right">${fmt(tStax)}</td>
                            <td class="text-right">${fmt(tFtax)}</td>
                            <td class="text-right">${fmt(tCarr)}</td>
                            <td class="text-right">${fmt(tIncl)}</td>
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
    },

    exportExcel: function() {
        const self = window.SaleReportModule;
        if (self.reportData.length === 0) {
            alert("No data to export.");
            return;
        }

        let csvContent = "data:text/csv;charset=utf-8,";
        csvContent += "Invoice No.,Date,Customer,Amount,Discount,Amount Excl. Tax,Sales Tax,Further Tax,Carriage / Fr.,Amount Incl. Tax\n";

        let tAmt = 0, tDisc = 0, tExcl = 0, tStax = 0, tFtax = 0, tCarr = 0, tIncl = 0;

        self.reportData.forEach(row => {
            const amt = parseFloat(row.amount || 0);
            const disc = parseFloat(row.discount || 0);
            const excl = parseFloat(row.amount_excl_tax || 0);
            const stax = parseFloat(row.sales_tax || 0);
            const ftax = parseFloat(row.further_tax || 0);
            const carr = parseFloat(row.carriage_fr || 0);
            const incl = parseFloat(row.amount_incl_tax || 0);
            
            let dispDate = row.date || '';
            if (dispDate) {
                const parts = dispDate.split('-');
                if (parts.length === 3) {
                    dispDate = `${parts[2]}-${parts[1]}-${parts[0].substring(2)}`;
                }
            }

            const prefix = row.is_tax_invoice == 1 ? 'STI' : 'SV';
            const invNoDisp = `${prefix} ${row.invoice_no}`;

            const name = `"${(row.customer_name || '').replace(/"/g, '""')}"`;
            csvContent += `${invNoDisp},${dispDate},${name},${amt},${disc},${excl},${stax},${ftax},${carr},${incl}\n`;
            
            tAmt += amt;
            tDisc += disc;
            tExcl += excl;
            tStax += stax;
            tFtax += ftax;
            tCarr += carr;
            tIncl += incl;
        });

        csvContent += `,,Totals,${tAmt},${tDisc},${tExcl},${tStax},${tFtax},${tCarr},${tIncl}\n`;

        const encodedUri = encodeURI(csvContent);
        const link = document.createElement("a");
        link.setAttribute("href", encodedUri);
        link.setAttribute("download", "Sale_Summary.csv");
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    }
};

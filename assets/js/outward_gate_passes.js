(function() {
    window.OGPModule = {
        data: {
            currentId: null,
            items: [],
            gridRows: 18, // 18 rows standard
            vendorsAndCustomers: [],
            inventoryItems: [],
            jobs: [],
            locations: [],
            activeRowIndex: -1,
            suggestIndex: -1
        },

        init: async function() {
            console.log("Initializing Outward Gate Pass Module...");
            const container = document.getElementById('outwardGatePassContainer');
            if (!container) {
                console.warn("Outward Gate Pass container not found, retrying in 100ms...");
                setTimeout(() => this.init(), 100);
                return;
            }
            await this.loadDependencies();
            this.setupEventListeners();
            await this.resetForm(true);
        },

        loadInventory: async function() {
            if (window.allInventoryItems && window.allInventoryItems.length > 0) {
                this.data.inventoryItems = window.allInventoryItems;
                return this.data.inventoryItems;
            }
            if (typeof window.loadSharedERPInventory === 'function') {
                const items = await window.loadSharedERPInventory();
                if (items && items.length > 0) {
                    this.data.inventoryItems = items;
                    return items;
                }
            }
            if (window.SaleOrderModule && Array.isArray(window.SaleOrderModule.inventory) && window.SaleOrderModule.inventory.length > 0) {
                this.data.inventoryItems = window.SaleOrderModule.inventory;
                return this.data.inventoryItems;
            }
            if (window.POModule && Array.isArray(window.POModule.inventory) && window.POModule.inventory.length > 0) {
                this.data.inventoryItems = window.POModule.inventory;
                return this.data.inventoryItems;
            }
            if (window.PIModule && Array.isArray(window.PIModule.inventory) && window.PIModule.inventory.length > 0) {
                this.data.inventoryItems = window.PIModule.inventory;
                return this.data.inventoryItems;
            }
            const coId = this.getCompanyId();
            try {
                const res = await fetch(`api/sale_order.php?action=get_all_items&company_id=${coId}`);
                if (res.ok) {
                    const data = await res.json();
                    if (Array.isArray(data) && data.length > 0) {
                        this.data.inventoryItems = data.map(i => ({
                            id: i.id || i.coa_list_id,
                            code: String(i.item_code || i.code || '').trim(),
                            item_code: String(i.item_code || i.code || '').trim(),
                            name: String(i.item_name || i.name || i.description || '').trim(),
                            item_name: String(i.item_name || i.name || i.description || '').trim(),
                            description: String(i.description || i.item_name || '').trim(),
                            hs_code: i.hs_code || '0000.0000',
                            unit: i.unit || 'Pcs',
                            sales_price: parseFloat(i.sales_price || i.selling_price || i.rate || 0),
                            purchase_price: parseFloat(i.purchase_price || i.cost_price || i.rate || 0),
                            qty_per_piece: parseFloat(i.qty_per_piece || 0)
                        }));
                        return this.data.inventoryItems;
                    }
                }
            } catch (err) {}
            return [];
        },

        loadDependencies: async function() {
            try {
                const coId = this.getCompanyId();
                const [partyRes, jobRes, locRes] = await Promise.all([
                    fetch(`api/sale_order.php?action=get_customers_and_vendors&company_id=${coId}`),
                    fetch(`api/jobs.php?action=get_jobs&company_id=${coId}`),
                    fetch(`api/inventory.php?action=get_locations&company_id=${coId}`)
                ]);

                this.data.vendorsAndCustomers = await partyRes.json();
                this.data.jobs = await jobRes.json();
                this.data.locations = await locRes.json();

                await this.loadInventory();
                this.populateSelects();
            } catch (err) { console.error("OGP Dependency Load Error:", err); }
        },

        populateSelects: function() {
            const jobDropdown = document.getElementById('ogp_job_dropdown');
            const locDropdown = document.getElementById('ogp_location_dropdown');

            if (jobDropdown) {
                jobDropdown.innerHTML = '<div class="custom-select-option" data-value="">Select Option</div>' +
                    this.data.jobs.map(j => `<div class="custom-select-option" data-value="${j.id}">${j.job_no} - ${j.description || ''}</div>`).join('');
            }
            if (locDropdown) {
                locDropdown.innerHTML = '<div class="custom-select-option" data-value="">Select Option</div>' +
                    this.data.locations.map(l => `<div class="custom-select-option" data-value="${l.id}">${l.name}</div>`).join('');
            }
            this.setupCustomDropdowns();
            this.syncCustomDropdownTexts();
        },

        setupCustomDropdowns: function() {
            const configs = [
                { inputId: 'ogp_job_id', triggerId: 'ogp_job_trigger', textId: 'ogp_job_text', dropdownId: 'ogp_job_dropdown', defaultText: 'Select Option' },
                { inputId: 'ogp_location_id', triggerId: 'ogp_location_trigger', textId: 'ogp_location_text', dropdownId: 'ogp_location_dropdown', defaultText: 'Select Option' }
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
                    hiddenInput.value = opt.dataset.value || '';
                    textEl.textContent = opt.textContent || cfg.defaultText;
                    dropdown.querySelectorAll('.custom-select-option').forEach(o => o.classList.remove('selected', 'active'));
                    opt.classList.add('selected');
                    dropdown.style.display = 'none';
                    activeIdx = -1;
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

            if (!window._ogpCustomSelectDocClickBound) {
                window._ogpCustomSelectDocClickBound = true;
                document.addEventListener('click', (e) => {
                    if (!e.target.closest('#outwardGatePassContainer .custom-select-wrapper')) {
                        document.querySelectorAll('#outwardGatePassContainer .custom-select-dropdown').forEach(dd => {
                            dd.style.display = 'none';
                        });
                    }
                });
            }
        },

        syncCustomDropdownTexts: function() {
            const syncOne = (inputId, textId, dropdownId, defaultText) => {
                const val = document.getElementById(inputId)?.value || '';
                const textEl = document.getElementById(textId);
                const dropdown = document.getElementById(dropdownId);
                if (!textEl || !dropdown) return;
                let matchedText = defaultText;
                dropdown.querySelectorAll('.custom-select-option').forEach(opt => {
                    const isMatch = (opt.dataset.value || '') === String(val);
                    opt.classList.toggle('selected', isMatch);
                    if (isMatch) matchedText = opt.textContent;
                });
                textEl.textContent = matchedText;
            };
            syncOne('ogp_job_id', 'ogp_job_text', 'ogp_job_dropdown', 'Select Option');
            syncOne('ogp_location_id', 'ogp_location_text', 'ogp_location_dropdown', 'Select Option');
        },

        setupEventListeners: function() {
            const container = document.getElementById('outwardGatePassContainer');
            if (!container) return;

            // Customer search
            const customerInput = document.getElementById('ogp_customer_code');
            if (customerInput) {
                customerInput.addEventListener('input', (e) => this.handleCustomerSearch(e.target.value));
                customerInput.addEventListener('keydown', (e) => this.handleCustomerKey(e));
                customerInput.addEventListener('blur', () => setTimeout(() => {
                    const el = document.getElementById('ogp_customer_results');
                    if (el) el.style.display = 'none';
                }, 300));
            }

            // Grid event delegation
            const gridBody = document.querySelector('#ogp_grid tbody');
            if (gridBody) {
                gridBody.addEventListener('input', (e) => {
                    const row = e.target.closest('tr');
                    if (e.target.classList.contains('ogp-item-code')) {
                        this.handleItemSearch(e.target);
                    }
                    this.calculateRowQuantity(row);
                    this.calculateTotals();
                });

                gridBody.addEventListener('focusin', (e) => {
                    if (e.target.tagName === 'INPUT' && !e.target.readOnly) {
                        e.target.select();
                    }
                    if (e.target.classList.contains('ogp-item-code')) {
                        this.handleItemSearch(e.target);
                    }
                });

                gridBody.addEventListener('focusout', (e) => {
                    if (e.target.classList.contains('ogp-item-code')) {
                        const tr = e.target.closest('tr');
                        const codeVal = e.target.value.trim().toLowerCase();
                        setTimeout(() => {
                            const results = document.getElementById('ogp_item_results');
                            if (results) results.style.display = 'none';

                            if (codeVal && !e.target.dataset.id && this.data.inventoryItems && this.data.inventoryItems.length > 0) {
                                const exact = this.data.inventoryItems.find(i => String(i.item_code || i.code || '').toLowerCase() === codeVal)
                                    || (tr._currentMatches && tr._currentMatches.length === 1 ? tr._currentMatches[0] : null);
                                if (exact) {
                                    this.data.activeRowIndex = tr.dataset.index;
                                    this.selectItem(exact);
                                }
                            }
                        }, 250);
                    }
                });

                gridBody.addEventListener('click', (e) => {
                    if (e.target.classList.contains('ogp-row-selector')) {
                        gridBody.querySelectorAll('tr').forEach(r => r.classList.remove('ogp-row-selected'));
                        e.target.closest('tr').classList.add('ogp-row-selected');
                    }
                    if (e.target.classList.contains('ogp-item-code')) {
                        this.handleItemSearch(e.target);
                    }
                });

                gridBody.addEventListener('keydown', (e) => {
                    if (e.target.classList.contains('ogp-grid-input')) {
                        this.handleGridNavigation(e);
                    }
                });
            }

            // Global Ctrl+S shortcut within container
            container.addEventListener('keydown', (e) => {
                if (e.ctrlKey && e.key.toLowerCase() === 's') {
                    e.preventDefault();
                    this.saveOGP();
                }
            });

            // Keyboard delete logic for selected row (bind once)
            if (!window._ogpGlobalKeydownBound) {
                window._ogpGlobalKeydownBound = true;
                document.addEventListener('keydown', (e) => {
                    const cont = document.getElementById('outwardGatePassContainer');
                    if (!cont || cont.offsetParent === null) return;
                    if (e.key === 'Delete' && e.target.tagName !== 'INPUT' && e.target.tagName !== 'TEXTAREA') {
                        const selectedRow = document.querySelector('#ogp_grid tbody tr.ogp-row-selected');
                        if (selectedRow) {
                            selectedRow.querySelectorAll('input').forEach(inp => inp.value = '');
                            const codeInput = selectedRow.querySelector('.ogp-item-code');
                            if (codeInput) {
                                delete codeInput.dataset.id;
                                delete codeInput.dataset.qtyPerPiece;
                            }
                            this.calculateTotals();
                        }
                    }
                });
            }

            // Cancellation Stamp Toggle
            const cancelCheck = document.getElementById('ogp_is_cancelled');
            if (cancelCheck) {
                cancelCheck.addEventListener('change', () => this.updateCancellationUI());
            }
        },

        handleCustomerSearch: function(val) {
            const results = document.getElementById('ogp_customer_results');
            if (!results) return;

            if (!val.trim()) {
                results.style.display = 'none';
                return;
            }

            const query = val.toLowerCase();
            const matches = this.data.vendorsAndCustomers.filter(p => 
                p.type === 'customer' &&
                ((typeof window.smartSearchMatchWord === 'function' ? window.smartSearchMatchWord(p.code.toLowerCase(), query) : p.code.toLowerCase().includes(query)) || 
                 (typeof window.smartSearchMatchWord === 'function' ? window.smartSearchMatchWord(p.name.toLowerCase(), query) : p.name.toLowerCase().includes(query)))
            ).slice(0, 10);

            if (matches.length === 0) {
                results.style.display = 'none';
                return;
            }

            this.data.suggestIndex = -1;
            results.innerHTML = matches.map((p, idx) => `
                <div class="so-suggest-item" data-index="${idx}">
                    <span class="code" style="color: var(--theme-primary, #1F4E79); font-weight: 800;">${p.code}</span>
                    <span class="name" style="margin-left: 10px;">${p.name}</span>
                </div>
            `).join('');

            results.style.display = 'block';

            // Bind click
            results.querySelectorAll('.so-suggest-item').forEach(item => {
                item.addEventListener('mousedown', (e) => {
                    const idx = item.dataset.index;
                    this.selectCustomer(matches[idx]);
                });
            });
        },

        handleCustomerKey: function(e) {
            const results = document.getElementById('ogp_customer_results');
            if (!results || results.style.display === 'none') return;

            const items = results.querySelectorAll('.so-suggest-item');
            if (items.length === 0) return;

            if (e.key === 'ArrowDown') {
                e.preventDefault();
                this.data.suggestIndex = (this.data.suggestIndex + 1) % items.length;
                this.updateSuggestHighlight(items);
            } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                this.data.suggestIndex = (this.data.suggestIndex - 1 + items.length) % items.length;
                this.updateSuggestHighlight(items);
            } else if (e.key === 'Enter') {
                e.preventDefault();
                if (this.data.suggestIndex > -1) {
                    items[this.data.suggestIndex].dispatchEvent(new Event('mousedown'));
                }
            }
        },

        selectCustomer: function(party) {
            document.getElementById('ogp_customer_code').value = party.code;
            document.getElementById('ogp_customer_name').value = party.name;
            document.getElementById('ogp_customer_address').value = party.address || '';
            document.getElementById('ogp_customer_phone').value = party.telephone || '';
            
            const results = document.getElementById('ogp_customer_results');
            if (results) results.style.display = 'none';
        },

        handleItemSearch: async function(input) {
            let results = document.getElementById('ogp_item_results');
            if (!results) {
                results = document.createElement('div');
                results.id = 'ogp_item_results';
                results.className = 'grid-suggest so-suggest-box';
                results.style.display = 'none';
                results.style.position = 'fixed';
                results.style.zIndex = '999999999';
                document.body.appendChild(results);
            }

            const row = input.closest('tr');
            this.data.activeRowIndex = row.dataset.index;

            const val = input.value.trim().toLowerCase();
            if (!val) {
                results.style.display = 'none';
                return;
            }

            if (!this.data.inventoryItems || this.data.inventoryItems.length === 0) {
                await this.loadInventory();
            }

            const searchWords = val.split(/\s+/);
            const matches = typeof window.smartSearchFilterAndSort === 'function' ? 
                window.smartSearchFilterAndSort(this.data.inventoryItems, val) : 
                (this.data.inventoryItems || []).filter(item => {
                    const code = String(item.item_code || item.code || '');
                    const name = String(item.item_name || item.name || item.description || '');
                    const searchStr = `${code} ${name}`.toLowerCase();
                    return searchWords.every(word => (typeof window.smartSearchMatchWord === 'function' ? window.smartSearchMatchWord(searchStr, word) : searchStr.includes(word)));
                }).slice(0, 30);

            if (matches.length > 0) {
                this.data.suggestIndex = -1;
                const maxLimit = (typeof window.getGridDropdownSettings === 'function' ? window.getGridDropdownSettings().maxRows : 20);
                this.currentMatches = matches.slice(0, maxLimit);
                row._currentMatches = this.currentMatches;

                results.innerHTML = typeof window.renderGlobalItemSuggestHTML === 'function' ?
                    window.renderGlobalItemSuggestHTML(this.currentMatches, { isPurchase: false }) :
                    this.currentMatches.map((item, idx) => `
                    <div class="suggest-item so-suggest-item" data-index="${idx}" style="padding:5px 8px; cursor:pointer; font-size:11px; border-bottom:1px solid #f1f5f9;">
                        <b>${item.item_code || item.code}</b> &nbsp; ${item.item_name || item.name || ''}
                    </div>`).join('');

                results.style.display = 'block';

                if (typeof window.positionGridDropdown === 'function') {
                    window.positionGridDropdown(results, input);
                } else {
                    results.style.position = 'fixed';
                    results.style.zIndex = '999999999';
                    results.style.display = 'block';
                }

                const items = results.querySelectorAll('.suggest-item, .so-suggest-item');
                items.forEach((el, idx) => {
                    el.addEventListener('mouseenter', () => {
                        this.data.suggestIndex = idx;
                        this.updateSuggestHighlight(items);
                    });
                    el.addEventListener('mousedown', (e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        this.selectItem(this.currentMatches[idx]);
                    });
                });
            } else {
                results.style.display = 'none';
            }

            // Auto add row if at last row and typing
            const tbody = document.querySelector('#ogp_grid tbody');
            if (row && tbody && row === tbody.lastElementChild && val !== '') {
                if (typeof this.addRow === 'function') {
                    this.addRow(tbody.children.length + 1);
                }
            }
        },

        handleItemKey: function(e) {
            const results = document.getElementById('ogp_item_results');
            if (!results || results.style.display === 'none') return false;

            const items = results.querySelectorAll('.suggest-item, .so-suggest-item');
            if (items.length === 0) return false;

            if (e.key === 'ArrowDown') {
                e.preventDefault();
                this.data.suggestIndex = (this.data.suggestIndex + 1) % items.length;
                this.updateSuggestHighlight(items);
                return true;
            } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                this.data.suggestIndex = (this.data.suggestIndex - 1 + items.length) % items.length;
                this.updateSuggestHighlight(items);
                return true;
            } else if (e.key === 'Enter') {
                if (this.data.suggestIndex > -1 && this.currentMatches && this.currentMatches[this.data.suggestIndex]) {
                    e.preventDefault();
                    this.selectItem(this.currentMatches[this.data.suggestIndex]);
                    return true;
                }
            }
            return false;
        },

        selectItem: function(item) {
            const row = document.querySelector(`#ogp_grid tbody tr[data-index="${this.data.activeRowIndex}"]`);
            if (row && item) {
                const codeInput = row.querySelector('.ogp-item-code');
                codeInput.value = item.item_code || item.code || '';
                codeInput.dataset.id = item.id;
                codeInput.dataset.qtyPerPiece = item.qty_per_piece || 0;
                
                row.querySelector('.ogp-hs-code').value = item.hs_code || '';
                row.querySelector('.ogp-desc').value = item.item_name || item.name || item.description || '';
                row.querySelector('.ogp-unit').value = item.unit || 'Pcs';
                row.querySelector('.ogp-pieces').value = '';
                
                const results = document.getElementById('ogp_item_results');
                if (results) results.style.display = 'none';
                
                this.calculateRowQuantity(row);
                this.calculateTotals();
                
                const pieces = row.querySelector('.ogp-pieces');
                if (pieces) {
                    pieces.focus();
                    pieces.select();
                }
            }
        },

        calculateRowQuantity: function(row) {
            if (!row) return;
            const codeInput = row.querySelector('.ogp-item-code');
            const piecesInput = row.querySelector('.ogp-pieces');
            const qtyInput = row.querySelector('.ogp-qty');
            if (!codeInput || !piecesInput || !qtyInput) return;

            const factor = parseFloat(codeInput.dataset.qtyPerPiece) || 0;
            const pieces = parseFloat(piecesInput.value) || 0;
            
            if (pieces > 0 && factor > 0) {
                qtyInput.value = (pieces * factor).toFixed(4);
            }
        },

        updateSuggestHighlight: function(items) {
            items.forEach((item, i) => {
                if (i === this.data.suggestIndex) item.classList.add('active');
                else item.classList.remove('active');
            });
            if (this.data.suggestIndex > -1 && items[this.data.suggestIndex]) {
                items[this.data.suggestIndex].scrollIntoView({ block: 'nearest' });
            }
        },

        handleGridNavigation: function(e) {
            const input = e.target;
            const row = input.closest('tr');
            const rows = Array.from(document.querySelectorAll('#ogp_grid tbody tr'));
            const colIndex = input.closest('td').cellIndex;
            const rowIndex = rows.indexOf(row);
            const gridBody = document.querySelector('#ogp_grid tbody');
            const suggest = document.getElementById('ogp_item_results');

            if (input.classList.contains('ogp-item-code')) {
                if (this.handleItemKey(e)) return;
            }

            const getVisibleRowInputs = (r) => Array.from(r.querySelectorAll('input:not([readonly]):not([type="hidden"])')).filter(i => i.offsetWidth > 0);
            const getAllVisibleInputs = () => Array.from(gridBody.querySelectorAll('input:not([readonly]):not([type="hidden"])')).filter(i => i.offsetWidth > 0);
            const rowInputs = getVisibleRowInputs(row);
            const colIdx = rowInputs.indexOf(input);

            if (e.key === 'ArrowDown') {
                e.preventDefault();
                if (suggest && suggest.style.display === 'block') { suggest.style.display = 'none'; this.data.suggestIndex = -1; }
                const nextTr = row.nextElementSibling;
                if (nextTr) {
                    const nextRowInputs = getVisibleRowInputs(nextTr);
                    if (nextRowInputs[colIdx]) {
                        nextRowInputs[colIdx].focus();
                        nextRowInputs[colIdx].select();
                    }
                }
            } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                if (suggest && suggest.style.display === 'block') { suggest.style.display = 'none'; this.data.suggestIndex = -1; }
                const prevTr = row.previousElementSibling;
                if (prevTr) {
                    const prevRowInputs = getVisibleRowInputs(prevTr);
                    if (prevRowInputs[colIdx]) {
                        prevRowInputs[colIdx].focus();
                        prevRowInputs[colIdx].select();
                    }
                }
            } else if (e.key === 'Enter' || e.key === 'ArrowRight') {
                const isFullySelected = (input.selectionStart === 0 && input.selectionEnd === input.value.length) || input.value.length === 0;
                if (e.key === 'Enter' || (e.key === 'ArrowRight' && isFullySelected)) {
                    e.preventDefault();
                    if (suggest && suggest.style.display === 'block') { suggest.style.display = 'none'; this.data.suggestIndex = -1; }
                    const allInputs = getAllVisibleInputs();
                    const index = allInputs.indexOf(input);
                    if (index > -1 && index < allInputs.length - 1) {
                        allInputs[index + 1].focus();
                        allInputs[index + 1].select();
                    } else if (e.key === 'Enter') {
                        this.addRow(rows.length + 1);
                        setTimeout(() => {
                            const newInputs = getAllVisibleInputs();
                            if (newInputs[index + 1]) {
                                newInputs[index + 1].focus();
                                newInputs[index + 1].select();
                            } else {
                                const newRows = document.querySelectorAll('#ogp_grid tbody tr');
                                const firstInput = newRows[newRows.length - 1].querySelector('.ogp-item-code');
                                if (firstInput) { firstInput.focus(); firstInput.select(); }
                            }
                        }, 50);
                    }
                }
            } else if (e.key === 'ArrowLeft') {
                const isFullySelected = (input.selectionStart === 0 && input.selectionEnd === input.value.length) || input.value.length === 0;
                if (isFullySelected) {
                    e.preventDefault();
                    if (suggest && suggest.style.display === 'block') { suggest.style.display = 'none'; this.data.suggestIndex = -1; }
                    const allInputs = getAllVisibleInputs();
                    const index = allInputs.indexOf(input);
                    if (index > 0) {
                        allInputs[index - 1].focus();
                        allInputs[index - 1].select();
                    }
                }
            }
        },

        getNextInput: function(row, colIndex) {
            const inputs = Array.from(row.querySelectorAll('input'));
            const currentIdx = inputs.indexOf(row.cells[colIndex].querySelector('input'));
            return inputs[currentIdx + 1];
        },

        getPrevInput: function(row, colIndex) {
            const inputs = Array.from(row.querySelectorAll('input'));
            const currentIdx = inputs.indexOf(row.cells[colIndex].querySelector('input'));
            return inputs[currentIdx - 1];
        },

        resetForm: async function(full = false) {
            this.data.currentId = null;
            
            // Set fields to blank/defaults
            document.getElementById('ogp_date').value = new Date().toISOString().substring(0, 10);
            document.getElementById('ogp_po_no').value = '';
            document.getElementById('ogp_po_date').value = '';
            document.getElementById('ogp_dc_no').value = '';
            document.getElementById('ogp_dc_date').value = '';
            document.getElementById('ogp_job_id').value = '';
            const mainStore = this.data.locations.find(l => l.name === 'Main Store');
            document.getElementById('ogp_location_id').value = mainStore ? mainStore.id : '';
            this.syncCustomDropdownTexts();
            document.getElementById('ogp_vehicle_desc').value = '';
            document.getElementById('ogp_remarks').value = '';
            document.getElementById('ogp_driver_name').value = '';
            // Time of supply
            const now = new Date();
            const hh = String(now.getHours()).padStart(2, '0');
            const mm2 = String(now.getMinutes()).padStart(2, '0');
            document.getElementById('ogp_time_of_supply').value = `${hh}:${mm2}`;

            // Clear Customer details
            document.getElementById('ogp_customer_code').value = '';
            document.getElementById('ogp_customer_name').value = '';
            document.getElementById('ogp_customer_address').value = '';
            document.getElementById('ogp_customer_phone').value = '';

            // Cancellation
            document.getElementById('ogp_is_cancelled').checked = false;
            this.updateCancellationUI();

            // Clear Conversion Status Text
            this.data.converted_to_si_tax = 0;
            this.data.converted_to_si_nontax = 0;
            
            const txtTax = document.getElementById('ogp_converted_invtax_text');
            const noTax = document.getElementById('ogp_converted_invtax_no');
            if (noTax) { noTax.innerText = ''; noTax.removeAttribute('data-si-no'); }
            if (txtTax) txtTax.style.display = 'none';

            const txtNonTax = document.getElementById('ogp_converted_invnontax_text');
            const noNonTax = document.getElementById('ogp_converted_invnontax_no');
            if (noNonTax) { noNonTax.innerText = ''; noNonTax.removeAttribute('data-si-no'); }
            if (txtNonTax) txtNonTax.style.display = 'none';

            // Clear Grid rows
            const tbody = document.querySelector('#ogp_grid tbody');
            if (tbody) {
                tbody.innerHTML = '';
                for (let i = 0; i < this.data.gridRows; i++) {
                    this.addRow(i + 1);
                }
            }

            this.calculateTotals();

            // Get next serial number
            if (full) {
                try {
                    const session = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
                    const companyId = session.company_id || 1;
                    const res = await fetch(`api/outward_gate_passes.php?action=get_next_serial_no&company_id=${companyId}`);
                    const data = await res.json();
                    document.getElementById('ogp_sn').value = data.next_no || data.next_sn || 1;
                } catch (err) {
                    console.error('Fetch Next SN Error:', err);
                    document.getElementById('ogp_sn').value = 1;
                }
            }
        },

        addRow: function(sn) {
            const tbody = document.querySelector('#ogp_grid tbody');
            if (!tbody) return;

            const tr = document.createElement('tr');
            tr.dataset.index = sn - 1;

            tr.innerHTML = `
                <td class="ogp-row-selector" style="border: 1px solid #cbd5e0; text-align: center; font-size: 10px; color: #64748b; font-weight: bold;">${sn}</td>
                <td class="ogp-grid-cell">
                    <input type="text" class="ogp-grid-input ogp-item-code" autocomplete="off">
                </td>
                <td class="ogp-grid-cell">
                    <input type="text" class="ogp-grid-input ogp-hs-code" tabindex="-1">
                </td>
                <td class="ogp-grid-cell">
                    <input type="text" class="ogp-grid-input ogp-desc" tabindex="-1">
                </td>
                <td class="ogp-grid-cell">
                    <input type="text" class="ogp-grid-input ogp-pieces num">
                </td>
                <td class="ogp-grid-cell">
                    <input type="text" class="ogp-grid-input ogp-qty num">
                </td>
                <td class="ogp-grid-cell">
                    <input type="text" class="ogp-grid-input ogp-unit" readonly tabindex="-1">
                </td>
                <td class="ogp-grid-cell">
                    <input type="text" class="ogp-grid-input ogp-packing">
                </td>
            `;
            tbody.appendChild(tr);
        },

        calculateTotals: function() {
            let tPieces = 0, tQty = 0;
            document.querySelectorAll('#ogp_grid tbody tr').forEach(tr => {
                this.calculateRowQuantity(tr);
                tPieces += parseFloat(tr.querySelector('.ogp-pieces').value) || 0;
                tQty += parseFloat(tr.querySelector('.ogp-qty').value) || 0;
            });
            document.getElementById('ogp_total_pieces').value = tPieces.toFixed(2);
            document.getElementById('ogp_total_qty').value = tQty.toFixed(4);
        },

        getCompanyId: function() {
            return JSON.parse(localStorage.getItem('softifyx_session') || '{}').company_id || 1;
        },

        saveOGP: async function(silent = false) {
            const customerCode = document.getElementById('ogp_customer_code').value;
            const party = this.data.vendorsAndCustomers.find(p => p.code === customerCode);
            if (!party) { alert("Please select a valid Customer or Account."); return; }

            const data = {
                id: this.data.currentId,
                serial_no: document.getElementById('ogp_sn').value,
                date: document.getElementById('ogp_date').value,
                customer_coa_id: party.id,
                purchase_order_no: document.getElementById('ogp_po_no').value,
                purchase_order_date: document.getElementById('ogp_po_date').value,
                delivery_challan_no: document.getElementById('ogp_dc_no').value,
                delivery_challan_date: document.getElementById('ogp_dc_date').value,
                job_id: document.getElementById('ogp_job_id').value,
                inventory_location_id: document.getElementById('ogp_location_id').value,
                vehicle_description: document.getElementById('ogp_vehicle_desc').value,
                driver_name: document.getElementById('ogp_driver_name').value,
                time_of_supply: document.getElementById('ogp_time_of_supply').value,
                remarks: document.getElementById('ogp_remarks').value,
                total_pieces: document.getElementById('ogp_total_pieces').value,
                total_qty: document.getElementById('ogp_total_qty').value,
                is_cancelled: document.getElementById('ogp_is_cancelled').checked,
                converted_to_si_tax: this.data.converted_to_si_tax || 0,
                converted_to_si_nontax: this.data.converted_to_si_nontax || 0,
                items: []
            };

            document.querySelectorAll('#ogp_grid tbody tr').forEach(tr => {
                const codeInput = tr.querySelector('.ogp-item-code');
                const itemId = codeInput ? codeInput.dataset.id : null;
                if (itemId) {
                    data.items.push({
                        item_id: itemId,
                        hs_code: tr.querySelector('.ogp-hs-code').value || '',
                        description: tr.querySelector('.ogp-desc').value || '',
                        pieces: tr.querySelector('.ogp-pieces').value || 0,
                        qty: tr.querySelector('.ogp-qty').value || 0,
                        packing_detail: tr.querySelector('.ogp-packing').value || ''
                    });
                }
            });

            if (data.items.length === 0) { alert("Please add at least one item row to save."); return false; }

            if (typeof window.checkNegativeStockPolicy === 'function') {
                const stockOk = await window.checkNegativeStockPolicy({
                    items: data.items,
                    excludeParam: 'exclude_ogp_id',
                    excludeId: this.data.currentId || 0,
                    docLabel: 'Outward Gate Pass',
                    isCancelled: data.is_cancelled
                });
                if (!stockOk) return false;
            }

            try {
                const res = await fetch('api/outward_gate_passes.php?action=save', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(data)
                });
                const result = await res.json();
                if (result.status === 'success') {
                    if (!silent) {
                        alert("Outward Gate Pass saved successfully!");
                        this.resetForm(true);
                    } else {
                        this.data.currentId = result.id;
                    }
                } else {
                    alert("Error saving: " + (result.error || "Unknown error"));
                }
            } catch (err) {
                console.error("Save Error:", err);
                if (!silent) alert("Failed to save Outward Gate Pass.");
            }
        },

        navigateBySN: async function(sn, dir = '') {
            try {
                let url = `api/outward_gate_passes.php?action=fetch&sn=${sn}`;
                if (dir && (dir === 'next' || dir === 'prev')) {
                    url += `&dir=${dir}`;
                }
                const res = await fetch(url);
                if (res.ok) {
                    const data = await res.json();
                    this.fillForm(data);
                } else {
                    if (dir === 'next' || dir === 'last') {
                        this.showToast ? this.showToast('You are on the last record') : alert('You are on the last record');
                    } else if (dir === 'prev') {
                        this.showToast ? this.showToast('You are on the first record') : alert('You are on the first record');
                    } else {
                        alert('Record not found.');
                        this.resetForm(true);
                    }
                }
            } catch (err) { console.error(err); }
        },

        fillForm: function(data) {
            this.data.currentId = data.id;
            document.getElementById('ogp_sn').value = data.serial_no;
            document.getElementById('ogp_date').value = data.date;
            
            const party = this.data.vendorsAndCustomers.find(p => p.id == data.customer_coa_id);
            if (party) {
                this.selectCustomer(party);
            } else if (data.customer_code) {
                document.getElementById('ogp_customer_code').value = data.customer_code;
                document.getElementById('ogp_customer_name').value = data.customer_name || '';
                document.getElementById('ogp_customer_address').value = data.customer_address || '';
                document.getElementById('ogp_customer_phone').value = data.customer_phone || '';
            } else {
                // Fully empty case
                document.getElementById('ogp_customer_code').value = '';
                document.getElementById('ogp_customer_name').value = '';
                document.getElementById('ogp_customer_address').value = '';
                document.getElementById('ogp_customer_phone').value = '';
            }

            document.getElementById('ogp_po_no').value = data.purchase_order_no || '';
            document.getElementById('ogp_po_date').value = data.purchase_order_date || '';
            document.getElementById('ogp_dc_no').value = data.delivery_challan_no || '';
            document.getElementById('ogp_dc_date').value = data.delivery_challan_date || '';
            document.getElementById('ogp_job_id').value = data.job_id || '';
            document.getElementById('ogp_location_id').value = data.inventory_location_id || '';
            this.syncCustomDropdownTexts();
            document.getElementById('ogp_vehicle_desc').value = data.vehicle_description || '';
            document.getElementById('ogp_driver_name').value = data.driver_name || '';
            document.getElementById('ogp_time_of_supply').value = data.time_of_supply || '';
            document.getElementById('ogp_remarks').value = data.remarks || '';

            // Cancellation Check
            document.getElementById('ogp_is_cancelled').checked = (data.is_cancelled == 1);
            this.updateCancellationUI();

            // Load Conversion Status Text
            this.data.converted_to_si_tax = parseInt(data.converted_to_si_tax) || 0;
            this.data.converted_to_si_nontax = parseInt(data.converted_to_si_nontax) || 0;

            const txtTax = document.getElementById('ogp_converted_invtax_text');
            const noTax = document.getElementById('ogp_converted_invtax_no');
            if (this.data.converted_to_si_tax > 0) {
                if (noTax) {
                    noTax.innerText = this.data.converted_to_si_tax;
                    noTax.setAttribute('data-si-no', this.data.converted_to_si_tax);
                }
                if (txtTax) txtTax.style.display = 'block';
            } else {
                if (noTax) {
                    noTax.innerText = '';
                    noTax.removeAttribute('data-si-no');
                }
                if (txtTax) txtTax.style.display = 'none';
            }

            const txtNonTax = document.getElementById('ogp_converted_invnontax_text');
            const noNonTax = document.getElementById('ogp_converted_invnontax_no');
            if (this.data.converted_to_si_nontax > 0) {
                if (noNonTax) {
                    noNonTax.innerText = this.data.converted_to_si_nontax;
                    noNonTax.setAttribute('data-si-no', this.data.converted_to_si_nontax);
                }
                if (txtNonTax) txtNonTax.style.display = 'block';
            } else {
                if (noNonTax) {
                    noNonTax.innerText = '';
                    noNonTax.removeAttribute('data-si-no');
                }
                if (txtNonTax) txtNonTax.style.display = 'none';
            }

            // Fill rows
            const tbody = document.querySelector('#ogp_grid tbody');
            tbody.innerHTML = '';

            if (data.items && data.items.length > 0) {
                data.items.forEach((item, i) => {
                    this.addRow(i + 1);
                    const row = tbody.lastElementChild;
                    
                    const codeInput = row.querySelector('.ogp-item-code');
                    codeInput.value = item.item_code;
                    codeInput.dataset.id = item.item_id;
                    const invItem = this.data.inventoryItems.find(i => String(i.id) === String(item.item_id));
                    codeInput.dataset.qtyPerPiece = invItem ? (invItem.qty_per_piece || 0) : (item.qty_per_piece || 0);

                    row.querySelector('.ogp-hs-code').value = item.hs_code || (invItem ? invItem.hs_code : '') || '';
                    row.querySelector('.ogp-desc').value = item.description || '';
                    row.querySelector('.ogp-pieces').value = parseFloat(item.pieces) > 0 ? parseFloat(item.pieces) : '';
                    row.querySelector('.ogp-qty').value = parseFloat(item.qty).toFixed(4);
                    row.querySelector('.ogp-unit').value = item.unit || 'Pcs';
                    row.querySelector('.ogp-packing').value = item.packing_detail || '';
                });
            }

            const startPadIdx = data.items ? data.items.length : 0;
            for (let i = startPadIdx; i < this.data.gridRows; i++) {
                this.addRow(i + 1);
            }

            this.calculateTotals();
        },

        deleteOGP: async function() {
            if (!this.data.currentId) { alert("No document loaded to delete."); return; }
            if (!confirm("Are you absolutely sure you want to delete this Outward Gate Pass?")) return;

            try {
                const currentSN = document.getElementById('ogp_sn').value;
                const res = await fetch(`api/outward_gate_passes.php?action=delete&id=${this.data.currentId}`);
                const result = await res.json();
                if (result.status === 'success') {
                    alert("Outward Gate Pass deleted successfully!");
                    this.resetForm(false);
                    document.getElementById('ogp_sn').value = currentSN;
                } else {
                    alert("Delete failed: " + result.error);
                }
            } catch (err) { console.error(err); }
        },

        navigate: async function(dir) {
            const session = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
            const companyId = session.company_id || 1;
            let sn = parseInt(document.getElementById('ogp_sn').value) || 0;
            
            if (dir === 'prev' && sn === 0) dir = 'last';

            if (dir === 'last') {
                try {
                    const res = await fetch(`api/outward_gate_passes.php?action=get_next_serial_no&company_id=${companyId}`);
                    const data = await res.json();
                    sn = (data.next_no || data.next_sn || 2) - 1;
                    dir = undefined;
                } catch(e) { return; }
            } else if (sn === 0 || dir === 'this') {
                if (dir === 'next') {
                    try {
                        const res = await fetch(`api/outward_gate_passes.php?action=get_next_serial_no&company_id=${companyId}`);
                        const data = await res.json();
                        sn = (data.next_no || data.next_sn || 2) - 1;
                        dir = undefined;
                    } catch(e) { return; }
                } else if (dir !== 'next' && dir !== 'prev') {
                    sn = 1;
                    dir = undefined;
                }
            } else {
                if (dir !== 'next' && dir !== 'prev') {
                    dir = undefined;
                }
            }
            if (sn > 0 || dir) this.navigateBySN(sn, dir);
        },

        updateCancellationUI: function() {
            const isCancelled = document.getElementById('ogp_is_cancelled').checked;
            const stamp = document.getElementById('ogp_cancelled_stamp');
            if (stamp) {
                stamp.style.display = isCancelled ? 'block' : 'none';
            }
        },

        convertSaleInvoice: async function(isTaxMode = false) {
            if (!this.data.currentId) {
                alert("Please save the Outward Gate Pass first before converting to Sale Invoice.");
                return;
            }

            try {
                const coId = this.getCompanyId();
                const ogpSn = document.getElementById('ogp_sn').value;

                // Get next SI serial number to show on OGP form
                const isTaxVal = isTaxMode ? 1 : 0;
                const resSn = await fetch(`api/sale_invoice.php?action=get_next_serial&company_id=${coId}&is_tax=${isTaxVal}`);
                let nextSiSn = null;
                if (resSn.ok) {
                    const snData = await resSn.json();
                    nextSiSn = snData.next_sn;
                }

                // Show conversion text on OGP form
                if (nextSiSn) {
                    if (isTaxMode) {
                        const el = document.getElementById('ogp_converted_invtax_no');
                        const textEl = document.getElementById('ogp_converted_invtax_text');
                        if (el) {
                            el.innerText = nextSiSn;
                            el.setAttribute('data-si-no', nextSiSn);
                        }
                        if (textEl) textEl.style.display = 'block';
                        this.data.converted_to_si_tax = nextSiSn;
                    } else {
                        const el = document.getElementById('ogp_converted_invnontax_no');
                        const textEl = document.getElementById('ogp_converted_invnontax_text');
                        if (el) {
                            el.innerText = nextSiSn;
                            el.setAttribute('data-si-no', nextSiSn);
                        }
                        if (textEl) textEl.style.display = 'block';
                        this.data.converted_to_si_nontax = nextSiSn;
                    }
                    
                    // Save OGP with updated converted status
                    await this.saveOGP(true);
                }

                // Open Sale Invoice popup
                if (typeof window.openSecondaryModularPopup === 'function') {
                    window.openSecondaryModularPopup('Navigation/Sales/sale_invoice.html', 'fa-file-invoice', 'Sale Invoice', async () => {
                        if (window.SIModule && typeof window.SIModule.init === 'function') {
                            await window.SIModule.init();
                            if (typeof window.SIModule.fetchOGPData === 'function') {
                                window.SIModule.fetchOGPData(ogpSn, isTaxMode);
                            }
                        }
                    }, 'Sale Invoice', true, true);
                } else {
                    alert("Cannot open Sale Invoice window. Please try navigating manually.");
                }
            } catch (e) {
                console.error("Convert to SI Error:", e);
                alert("Failed to convert to Sale Invoice.");
            }
        },

        fetchDeliveryChallanData: async function(dcSn) {
            if (!dcSn) return;
            try {
                const coId = this.getCompanyId();
                const res = await fetch(`api/delivery_challan.php?action=fetch&sn=${dcSn}&company_id=${coId}`);
                const dc = await res.json();

                if (!dc || !dc.id) {
                    alert(`Delivery Challan #${dcSn} not found in database.`);
                    return;
                }

                // 1. Fill PO/Reference Details
                document.getElementById('ogp_po_no').value = dc.purchase_order_no || dc.customer_order_no || '';
                document.getElementById('ogp_po_date').value = dc.purchase_order_date || dc.customer_order_date || '';
                document.getElementById('ogp_dc_no').value = dc.serial_no || '';
                document.getElementById('ogp_dc_date').value = dc.date || '';

                // 2. Select Customer
                if (dc.customer_coa_id) {
                    const party = this.data.vendorsAndCustomers.find(p => p.id == dc.customer_coa_id);
                    if (party) {
                        this.selectCustomer(party);
                    }
                }

                // 3. Set Job ID dropdown
                if (dc.job_no) {
                    const matchedJob = this.data.jobs.find(j => j.job_no == dc.job_no);
                    if (matchedJob) {
                        document.getElementById('ogp_job_id').value = matchedJob.id;
                    }
                }

                // 4. Fill Grid Items
                const tbody = document.querySelector('#ogp_grid tbody');
                tbody.innerHTML = '';
                
                let totalQty = 0;

                if (dc.items && dc.items.length > 0) {
                    dc.items.forEach((item, idx) => {
                        this.addRow(idx + 1);
                        const row = tbody.lastElementChild;
                        
                        const codeInput = row.querySelector('.ogp-item-code');
                        if(codeInput) {
                            codeInput.value = item.item_code || '';
                            codeInput.dataset.id = item.item_id || '';
                            const invItem = this.data.inventoryItems.find(i => String(i.id) === String(item.item_id));
                            codeInput.dataset.qtyPerPiece = invItem ? (invItem.qty_per_piece || 0) : (item.qty_per_piece || 0);
                        }

                        const hsInput = row.querySelector('.ogp-hs-code');
                        if(hsInput) hsInput.value = item.hs_code || (invItem ? invItem.hs_code : '') || '';

                        const descInput = row.querySelector('.ogp-desc');
                        if(descInput) descInput.value = item.item_name || item.description || '';

                        const piecesInput = row.querySelector('.ogp-pieces');
                        if(piecesInput) piecesInput.value = parseFloat(item.pieces) > 0 ? parseFloat(item.pieces) : '';

                        const qtyInput = row.querySelector('.ogp-qty');
                        if(qtyInput) qtyInput.value = (parseFloat(item.qty || item.quantity) || 0).toFixed(4);

                        const unitInput = row.querySelector('.ogp-unit');
                        if(unitInput) {
                            const unitName = item.unit ? (item.unit.unit_name || item.unit.name || item.unit) : (item.unit_name || 'Pcs');
                            unitInput.value = typeof unitName === 'object' ? 'Pcs' : unitName;
                        }

                        const packingInput = row.querySelector('.ogp-packing');
                        if(packingInput) packingInput.value = item.packing_detail || '';
                    });
                } else {
                    this.addRow(1);
                }
                
                this.calculateTotals();
                
                document.getElementById('ogp_remarks').value = `Converted from Delivery Challan #${dcSn}`;
                
                alert(`Successfully loaded data from Delivery Challan #${dcSn}`);
                
            } catch (err) {
                console.error("Fetch DC Error:", err);
            }
        },

        fetchSaleInvoiceData: async function(invoiceNo, isTaxMode = false) {
            if (!invoiceNo) return;
            try {
                const coId = this.getCompanyId();
                const res = await fetch(`api/sale_invoice.php?action=get_invoice&serial_no=${invoiceNo}&is_tax=${isTaxMode ? 1 : 0}&company_id=${coId}`);
                const inv = await res.json();

                if (!inv || !inv.id) {
                    alert(`${isTaxMode ? 'Tax ' : ''}Sale Invoice #${invoiceNo} not found in database.`);
                    return;
                }

                // 1. Fill PO/Reference Details
                document.getElementById('ogp_po_no').value = inv.customer_order_no || '';
                document.getElementById('ogp_po_date').value = inv.customer_order_date || '';
                document.getElementById('ogp_dc_no').value = inv.delivery_challan_no || '';
                document.getElementById('ogp_dc_date').value = inv.delivery_challan_date || '';

                // 2. Select Customer
                if (inv.customer) {
                    const party = this.data.vendorsAndCustomers.find(p => p.id == inv.customer.coa_id || p.code === inv.customer.code);
                    if (party) {
                        this.selectCustomer(party);
                    } else {
                        document.getElementById('ogp_customer_code').value = inv.customer.code || '';
                        document.getElementById('ogp_customer_name').value = inv.customer.name || '';
                        document.getElementById('ogp_customer_address').value = inv.customer.address || '';
                        document.getElementById('ogp_customer_phone').value = inv.customer.telephone || '';
                    }
                }

                // 3. Set Job ID dropdown
                if (inv.job_no) {
                    const matchedJob = this.data.jobs.find(j => j.job_no == inv.job_no);
                    if (matchedJob) {
                        document.getElementById('ogp_job_id').value = matchedJob.id;
                    }
                }

                // 4. Fill Grid Items
                const tbody = document.querySelector('#ogp_grid tbody');
                tbody.innerHTML = '';

                if (inv.items && inv.items.length > 0) {
                    inv.items.forEach((item, i) => {
                        this.addRow(i + 1);
                        const row = tbody.lastElementChild;
                        const codeInput = row.querySelector('.ogp-item-code');
                        codeInput.value = item.item_code;
                        codeInput.dataset.id = item.item_coa_id || item.item_id;
                        codeInput.dataset.qtyPerPiece = item.qty_per_piece || item.qty_factor || 0;
                        
                        const invItem = this.data.inventoryItems.find(i => String(i.id) === String(item.item_coa_id || item.item_id));
                        row.querySelector('.ogp-hs-code').value = item.hs_code || (invItem ? invItem.hs_code : '') || '';
                        row.querySelector('.ogp-desc').value = item.description || item.item_name || '';
                        row.querySelector('.ogp-pieces').value = parseFloat(item.pieces) > 0 ? parseFloat(item.pieces) : '';
                        row.querySelector('.ogp-qty').value = parseFloat(item.quantity).toFixed(4);
                        row.querySelector('.ogp-unit').value = item.unit || 'Pcs';
                        row.querySelector('.ogp-packing').value = '';
                    });
                }

                // Pad up to 18 rows
                const startPadIdx = inv.items ? inv.items.length : 0;
                for (let i = startPadIdx; i < this.data.gridRows; i++) {
                    this.addRow(i + 1);
                }

                this.calculateTotals();
                alert(`Imported Sale Invoice #${invoiceNo} successfully!`);
            } catch (err) {
                console.error("Convert Invoice Error:", err);
                alert("System error importing Sale Invoice.");
            }
        },

        printOGP: function() {
            if (!this.data.currentId) { alert("Please save the document before printing."); return; }

            const session = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
            const companies = JSON.parse(localStorage.getItem('softifyx_companies') || '[]');
            const company = companies.find(c => c.id == session.company_id) || {};

            let compName = company.name || session.company_name || 'SEASTONE PLASTIC INDUSTRIES';
            compName = compName.toUpperCase().startsWith('M/S ') ? compName.toUpperCase() : 'M/S ' + compName.toUpperCase();
            compName = compName.replace(/^(M\/S\s*)+/i, 'M/S ');

            const compAddr = company.address || 'Plot No: 192/8, Road No: L-11, Industrial Estate Gadoon Amazai, Peshawar';
            const compPhone = company.phone || '+92 348 7240256';
            const compEmail = company.email || 'info@seastonepipes.com';

            const logoImg = document.getElementById('userLogo');
            const logoSrc = logoImg ? logoImg.src : '';

            const sn = document.getElementById('ogp_sn').value;
            const date = document.getElementById('ogp_date').value;
            const poNo = document.getElementById('ogp_po_no').value;
            const poDate = document.getElementById('ogp_po_date').value;
            const dcNo = document.getElementById('ogp_dc_no').value;
            const dcDate = document.getElementById('ogp_dc_date').value;
            const customerName = document.getElementById('ogp_customer_name').value;
            const customerAddr = document.getElementById('ogp_customer_address').value;
            const customerTel = document.getElementById('ogp_customer_phone').value;
            const vehicle = document.getElementById('ogp_vehicle_desc').value;
            const driver = document.getElementById('ogp_driver_name').value;
            const supplyTime = document.getElementById('ogp_time_of_supply').value;
            const remarks = document.getElementById('ogp_remarks').value;

            let itemsHtml = '';
            let totalPieces = 0;
            let totalQty = 0;
            document.querySelectorAll('#ogp_grid tbody tr').forEach((tr, i) => {
                const code = tr.querySelector('.ogp-item-code')?.value || '';
                const desc = tr.querySelector('.ogp-desc')?.value || '';
                const pieces = tr.querySelector('.ogp-pieces')?.value || '';
                const qty = tr.querySelector('.ogp-qty')?.value || '';
                const unit = tr.querySelector('.ogp-unit')?.value || 'Pcs';
                const packing = tr.querySelector('.ogp-packing')?.value || '';

                if (code) {
                    const parsedPieces = parseFloat(pieces) || 0;
                    const parsedQty = parseFloat(qty) || 0;
                    totalPieces += parsedPieces;
                    totalQty += parsedQty;

                    itemsHtml += `
                        <tr>
                            <td style="text-align:center; border: 1px solid #333; padding: 5px;">${i + 1}</td>
                            <td style="border: 1px solid #333; padding: 5px;">${desc}</td>
                            <td style="text-align:center; border: 1px solid #333; padding: 5px;">${parsedPieces > 0 ? parsedPieces : ''}</td>
                            <td style="text-align:center; border: 1px solid #333; padding: 5px;">${parsedQty > 0 ? parsedQty.toFixed(4) + ' ' + unit : ''}</td>
                            <td style="border: 1px solid #333; padding: 5px;">${packing}</td>
                        </tr>
                    `;
                }
            });

            const printedBy = session.name || session.username || 'Administrator';

            const html = `
                <!DOCTYPE html>
                <html>
                <head>
                    <title>Outward Gate Pass - ${sn}</title>
                    <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/5.15.4/css/all.min.css">
                    <style>
                        @page { margin: 0; size: auto; }
                        body { font-family: 'Segoe UI', Arial, sans-serif; font-size: 11px; color: #333; line-height: 1.4; margin: 10mm; padding: 20px; background: white; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
                        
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

                        .title-row { display: flex; justify-content: space-between; align-items: flex-end; margin-bottom: 15px; }

                        .info-boxes { display: flex; gap: 20px; margin-bottom: 20px; }
                        .info-box { flex: 1; border: 1px solid #333; padding: 8px; position: relative; min-height: 100px; }
                        .box-label { font-weight: bold; width: 100px; display: inline-block; }

                        .grid-table { width: 100%; border-collapse: collapse; margin-bottom: 15px; }
                        .grid-table thead th { border: 1px solid #333; background: #f1f5f9; padding: 6px 4px; text-align: left; font-size: 11px; }
                        .grid-table tbody td { padding: 5px; border: 1px solid #333; }
                        .grid-table tfoot td { border: 2px solid #333; padding: 6px 4px; font-weight: bold; }

                        .footer { margin-top: 50px; }
                        .signature-line { border-top: 1px solid #333; width: 180px; margin-top: 40px; text-align: center; font-weight: bold; font-size: 10px; }
                    </style>
                </head>
                <body>
                    <div class="header-area">
                        <div class="logo-box">
                            <img src="${logoSrc}" alt="Logo" onerror="this.style.display='none'">
                        </div>
                        <div class="company-info">
                            <div class="company-name">${compName}</div>
                            <div class="company-contacts">
                                <div class="contact-row">
                                    <span><i class="fas fa-map-marker-alt"></i> ${compAddr}</span>
                                </div>
                                <div class="contact-row">
                                    <span><i class="fas fa-phone-alt"></i> ${compPhone}</span>
                                    <span><i class="fas fa-envelope"></i> ${compEmail}</span>
                                </div>
                            </div>
                        </div>
                        <div class="invoice-badge-area">
                            <div class="invoice-title">OUTWARD GATE PASS</div>
                            <div class="invoice-type-badge">STORE ISSUE</div>
                        </div>
                    </div>

                    <div class="title-row">
                        <div>
                            <div><b>Serial No.</b> &nbsp; <span style="font-size:14px; font-weight:bold; color:blue;">${sn}</span></div>
                            <div style="margin-top:4px;"><b>Date</b> &nbsp; ${date}</div>
                        </div>
                    </div>

                    <div class="info-boxes">
                        <div class="info-box">
                            <span style="position: absolute; top: -8px; left: 10px; background: #fff; padding: 0 4px; font-size: 9px; font-weight: bold; color: #1F4E79;">CUSTOMER / ACCOUNT</span>
                            <div style="margin-top: 5px;"><span class="box-label">M/s:</span> <b>${customerName}</b></div>
                            <div><span class="box-label">Address:</span> ${customerAddr}</div>
                            <div style="margin-top:10px;"><span class="box-label">Telephone:</span> ${customerTel}</div>
                        </div>
                        <div class="info-box">
                            <span style="position: absolute; top: -8px; left: 10px; background: #fff; padding: 0 4px; font-size: 9px; font-weight: bold; color: #1F4E79;">REFERENCE DETAILS</span>
                            <div style="margin-top: 5px;"><span class="box-label">Purchase Order:</span> ${poNo ? `${poNo} ${poDate ? `Dated ${poDate}` : ''}` : 'N/A'}</div>
                            <div><span class="box-label">Delivery Challan:</span> ${dcNo ? `${dcNo} ${dcDate ? `Dated ${dcDate}` : ''}` : 'N/A'}</div>
                            <div><span class="box-label">Time of Supply:</span> ${supplyTime}</div>
                            <div><span class="box-label">Vehicle No:</span> ${vehicle}</div>
                            <div><span class="box-label">Driver Name:</span> ${driver}</div>
                        </div>
                    </div>

                    <table class="grid-table">
                        <thead>
                            <tr>
                                <th style="width:40px; text-align:center;">Serial</th>
                                <th>Item Description</th>
                                <th style="width:60px; text-align:center;">Pieces</th>
                                <th style="width:80px; text-align:center;">Quantity</th>
                                <th style="width:120px;">Packing Detail</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${itemsHtml}
                        </tbody>
                        <tfoot>
                            <tr style="font-weight: bold; background: #f1f5f9;">
                                <td colspan="2" style="text-align: right; border: 1px solid #333; border-top: 2px solid #333; padding: 6px 4px; font-size: 11px;">TOTALS</td>
                                <td style="text-align: center; border: 1px solid #333; border-top: 2px solid #333; padding: 6px 4px; font-size: 11px;">${totalPieces.toFixed(2)}</td>
                                <td style="text-align: center; border: 1px solid #333; border-top: 2px solid #333; padding: 6px 4px; font-size: 11px;">${totalQty.toFixed(4)}</td>
                                <td style="border: 1px solid #333; border-top: 2px solid #333; padding: 6px 4px;"></td>
                            </tr>
                        </tfoot>
                    </table>

                    <div><b>Remarks:</b> ${remarks}</div>

                    <div class="footer">
                        <table width="100%">
                            <tr>
                                <td width="50%">
                                    <div class="signature-line">Authorized Signatures</div>
                                    <div style="font-size: 9px; margin-top: 5px;">Printed By: ${printedBy}</div>
                                </td>
                                <td width="50%" align="right">
                                    <div class="signature-line" style="margin-left:auto;">Receiver Signatures</div>
                                </td>
                            </tr>
                        </table>
                    </div>
                </body>
                </html>
            `;

            let printFrame = document.getElementById('ogp_print_frame');
            if (!printFrame) {
                printFrame = document.createElement('iframe');
                printFrame.id = 'ogp_print_frame';
                printFrame.style.display = 'none';
                document.body.appendChild(printFrame);
            }

            const doc = printFrame.contentWindow.document;
            doc.open();
            doc.write(html);
            doc.close();

            printFrame.contentWindow.focus();
            setTimeout(() => {
                printFrame.contentWindow.print();
            }, 500);
        },

    openFindModal: async function() {
        const modal = document.getElementById('ogp_find_modal');
        if (modal) modal.style.display = 'flex';
        
        const searchInput = document.getElementById('ogp_find_search');
        if (searchInput) searchInput.focus();
        
        if (!this.findKeydownAdded) {
            document.addEventListener('keydown', (e) => this.handleFindKeyDown(e));
            this.findKeydownAdded = true;
        }

        await this.renderFindTable();
    },

    closeFindModal: function() {
        const modal = document.getElementById('ogp_find_modal');
        if (modal) modal.style.display = 'none';
    },

    renderFindTable: async function() {
        const session = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
        const companyId = session.company_id || 1;
        const tbody = document.getElementById('ogp_find_table_body');
        if (!tbody) return;
        
        tbody.innerHTML = '<tr><td colspan="7" style="text-align:center; padding:10px;">Loading...</td></tr>';
        
        try {
            const res = await fetch(`api/outward_gate_passes.php?action=search_ogps&company_id=${companyId}`);
            this.findData = await res.json();
            // Default sort to ascending serial number
            this.findSortField = 'serial_no';
            this.findSortDesc = false;
            this.filterFindTable();
        } catch (e) {
            tbody.innerHTML = `<tr><td colspan="7" style="text-align:center; padding:10px; color:red;">Failed to load data: ${e.message}</td></tr>`;
        }
    },

    filterFindTable: function() {
        const q = (document.getElementById('ogp_find_search')?.value || '').toLowerCase();
        const field = document.getElementById('ogp_find_field')?.value || 'serial_no';
        
        let filtered = this.findData;
        if (q) {
            filtered = this.findData.filter(ogp => {
                const val = (ogp[field]?.toString() || '').toLowerCase();
                return val.includes(q);
            });
        }
        this.sortFindGrid(this.findSortField, filtered);
    },

    sortFindGrid: function(field, dataToRender = null) {
        if (field && this.findSortField === field && dataToRender === null) {
            this.findSortDesc = !this.findSortDesc;
        } else if (field) {
            this.findSortField = field;
            if (dataToRender === null) {
                this.findSortDesc = (field === 'serial_no') ? false : true; 
            }
        }
        
        let data = dataToRender || this.findData.filter(ogp => {
            const q = (document.getElementById('ogp_find_search')?.value || '').toLowerCase();
            if(!q) return true;
            const filterField = document.getElementById('ogp_find_field')?.value || 'serial_no';
            return (ogp[filterField]?.toString() || '').toLowerCase().includes(q);
        });

        data.sort((a, b) => {
            let valA = a[this.findSortField];
            let valB = b[this.findSortField];
            
            if (this.findSortField === 'serial_no') {
                valA = parseInt(valA) || 0;
                valB = parseInt(valB) || 0;
            } else {
                valA = (valA || '').toString().toLowerCase();
                valB = (valB || '').toString().toLowerCase();
            }
            
            if (valA < valB) return this.findSortDesc ? 1 : -1;
            if (valA > valB) return this.findSortDesc ? -1 : 1;
            return 0;
        });
        
        this.renderFindGrid(data);
    },

    renderFindGrid: function(data) {
        const tbody = document.getElementById('ogp_find_table_body');
        if (!tbody) return;
        tbody.innerHTML = '';
        
        if (data.length === 0) {
            tbody.innerHTML = '<tr><td colspan="7" style="text-align:center; padding:10px;">No records found</td></tr>';
            this.findSelectedIndex = -1;
            this.updateFindFooter(null);
            return;
        }

        data.forEach((ogp, index) => {
            const tr = document.createElement('tr');
            tr.style.cursor = 'pointer';
            tr.style.borderBottom = '1px solid #cbd5e0';
            tr.onmouseover = () => { if (index !== this.findSelectedIndex) tr.style.backgroundColor = '#f1f5f9'; };
            tr.onmouseout = () => { if (index !== this.findSelectedIndex) tr.style.backgroundColor = 'transparent'; };
            
            tr.onclick = () => {
                this.findSelectedIndex = index;
                this.renderFindGrid(data);
            };

            tr.ondblclick = () => {
                this.selectFindRow(ogp);
            };

            if (index === this.findSelectedIndex) {
                tr.style.backgroundColor = 'var(--theme-primary, #1F4E79)';
                tr.style.color = 'white';
                this.updateFindFooter(ogp);
            } else {
                tr.style.backgroundColor = 'transparent';
                tr.style.color = '#334155';
            }

            tr.innerHTML = `
                <td style="padding: 4px; border: 1px solid #cbd5e0;">${ogp.serial_no || ''}</td>
                <td style="padding: 4px; border: 1px solid #cbd5e0;">${ogp.date || ''}</td>
                <td style="padding: 4px; border: 1px solid #cbd5e0;">${ogp.customer_name || ''}</td>
                <td style="padding: 4px; border: 1px solid #cbd5e0;">${ogp.purchase_order_no || ''}</td>
                <td style="padding: 4px; border: 1px solid #cbd5e0;">${ogp.delivery_challan_no || ''}</td>
                <td style="padding: 4px; border: 1px solid #cbd5e0;">${ogp.time_of_supply || ''}</td>
                <td style="padding: 4px; border: 1px solid #cbd5e0; text-align: center;">${ogp.is_cancelled || ''}</td>
            `;
            tbody.appendChild(tr);
        });

        // Ensure selected row is visible
        if (this.findSelectedIndex >= 0) {
            const selectedRow = tbody.children[this.findSelectedIndex];
            if (selectedRow) selectedRow.scrollIntoView({ block: 'nearest' });
        }
    },

    handleFindKeyDown: function(e) {
        const modal = document.getElementById('ogp_find_modal');
        if (!modal || modal.style.display === 'none') return;

        const tbody = document.getElementById('ogp_find_table_body');
        if (!tbody || tbody.children.length === 0 || tbody.children[0].cells.length === 1) return;

        const rowCount = tbody.children.length;

        if (e.key === 'ArrowDown') {
            e.preventDefault();
            this.findSelectedIndex = (this.findSelectedIndex + 1) % rowCount;
            this.filterFindTable(); // Re-render to highlight
        } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            this.findSelectedIndex = (this.findSelectedIndex - 1 + rowCount) % rowCount;
            this.filterFindTable();
        } else if (e.key === 'Enter') {
            e.preventDefault();
            if (this.findSelectedIndex >= 0 && this.findSelectedIndex < rowCount) {
                // Find the data array currently rendered
                const q = (document.getElementById('ogp_find_search')?.value || '').toLowerCase();
                const filterField = document.getElementById('ogp_find_field')?.value || 'serial_no';
                let data = this.findData.filter(ogp => (ogp[filterField]?.toString() || '').toLowerCase().includes(q));
                
                data.sort((a, b) => {
                    let valA = a[this.findSortField];
                    let valB = b[this.findSortField];
                    if (this.findSortField === 'serial_no') {
                        valA = parseInt(valA) || 0;
                        valB = parseInt(valB) || 0;
                    } else {
                        valA = (valA || '').toString().toLowerCase();
                        valB = (valB || '').toString().toLowerCase();
                    }
                    if (valA < valB) return this.findSortDesc ? 1 : -1;
                    if (valA > valB) return this.findSortDesc ? -1 : 1;
                    return 0;
                });
                
                const selectedOGP = data[this.findSelectedIndex];
                if (selectedOGP) {
                    this.selectFindRow(selectedOGP);
                }
            }
        } else if (e.key === 'Escape') {
            this.closeFindModal();
        }
    },

    selectFindRow: async function(ogp) {
        if (!ogp || !ogp.serial_no) return;
        this.closeFindModal();
        document.getElementById('ogp_sn').value = ogp.serial_no;
        this.navigateBySN(ogp.serial_no);
    },

    updateFindFooter: function(ogp) {
        if (ogp) {
            document.getElementById('ogp_find_added_by').value = ogp.created_by || 'Administrator';
            document.getElementById('ogp_find_added_on').value = ogp.created_at ? new Date(ogp.created_at).toLocaleDateString() : '';
            document.getElementById('ogp_find_edited_by').value = ogp.updated_by || 'Administrator';
            document.getElementById('ogp_find_edited_on').value = ogp.updated_at ? new Date(ogp.updated_at).toLocaleDateString() : '';
        } else {
            document.getElementById('ogp_find_added_by').value = '';
            document.getElementById('ogp_find_added_on').value = '';
            document.getElementById('ogp_find_edited_by').value = '';
            document.getElementById('ogp_find_edited_on').value = '';
        }
    }

    };
})();






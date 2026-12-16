(function() {
    window.ITModule = {
        data: {
            currentId: null,
            items: [],
            gridRows: 40,
            inventoryItems: [],
            jobs: [],
            locations: [],
            employees: [],
            activeRowIndex: -1,
            suggestIndex: -1
        },

        init: async function() {
            console.log("Initializing Inventory Transfers Module...");
            const container = document.getElementById('inventoryTransfersContainer');
            if (!container) {
                setTimeout(() => this.init(), 100);
                return;
            }
            await this.loadDependencies();
            this.setupEventListeners();
            await this.resetForm(true);
        },

        openFindModal: async function() {
            const modal = document.getElementById('it_find_modal');
            if (modal) modal.style.display = 'flex';
            
            const searchInput = document.getElementById('it_find_search');
            if (searchInput) searchInput.focus();
            
            await this.renderFindTable();
        },

        closeFindModal: function() {
            const modal = document.getElementById('it_find_modal');
            if (modal) modal.style.display = 'none';
        },

        renderFindTable: async function() {
            const session = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
            const companyId = session.company_id || 1;
            const tbody = document.getElementById('it_find_table_body');
            if (!tbody) return;
            
            tbody.innerHTML = '<tr><td colspan="6" style="text-align:center; padding:10px;">Loading...</td></tr>';
            
            try {
                const res = await fetch(`api/inventory_transfers.php?action=search_transfers&company_id=${companyId}`);
                this.findData = await res.json();
                this.findSortField = 'serial_no';
                this.findSortDesc = false;
                this.filterFindTable();
            } catch (e) {
                tbody.innerHTML = '<tr><td colspan="6" style="text-align:center; padding:10px; color:red;">Failed to load data.</td></tr>';
            }
        },

        filterFindTable: function() {
            const q = (document.getElementById('it_find_search')?.value || '').toLowerCase();
            const field = document.getElementById('it_find_field')?.value || 'serial_no';
            
            let filtered = this.findData;
            if (q) {
                filtered = this.findData.filter(it => {
                    const val = (it[field]?.toString() || '').toLowerCase();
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
            
            let data = dataToRender || this.findData.filter(it => {
                const q = (document.getElementById('it_find_search')?.value || '').toLowerCase();
                if(!q) return true;
                const filterField = document.getElementById('it_find_field')?.value || 'serial_no';
                return (it[filterField]?.toString() || '').toLowerCase().includes(q);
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
            const tbody = document.getElementById('it_find_table_body');
            if (!tbody) return;
            tbody.innerHTML = '';
            
            if (!data || data.length === 0) {
                tbody.innerHTML = '<tr><td colspan="6" style="text-align:center; padding:10px;">No transfers found.</td></tr>';
                return;
            }

            data.forEach((it, index) => {
                const tr = document.createElement('tr');
                tr.dataset.index = index;
                tr.dataset.selected = 'false';
                
                const isPosted = (it.is_posted == 1);
                const isCancelled = (it.is_cancelled == 1);
                
                tr.innerHTML = `
                    <td class="row-selector" style="padding: 2px; border: 1px solid #cbd5e0; text-align: center;"><span class="row-indicator"></span></td>
                    <td style="padding: 2px 4px; border: 1px solid #cbd5e0; font-weight: bold;">${it.serial_no}</td>
                    <td style="padding: 2px 4px; border: 1px solid #cbd5e0;">${it.date}</td>
                    <td style="padding: 2px 4px; border: 1px solid #cbd5e0;">${it.reference_no || ''}</td>
                    <td style="padding: 2px 4px; border: 1px solid #cbd5e0; text-align: center; color: ${isPosted ? 'green' : '#888'};">${isPosted ? 'Yes' : 'No'}</td>
                    <td style="padding: 2px 4px; border: 1px solid #cbd5e0; font-weight: bold; color: ${isCancelled ? 'red' : 'inherit'};">${isCancelled ? 'CANCELLED' : ''}</td>
                `;
                
                tr.onclick = () => this.selectFindRow(tr, it);
                tr.ondblclick = () => {
                    this.closeFindModal();
                    document.getElementById('it_sn').value = it.serial_no;
                    this.navigateBySN(it.serial_no);
                };
                
                tbody.appendChild(tr);
            });
        },

        selectFindRow: function(tr, it) {
            const tbody = document.getElementById('it_find_table_body');
            if (!tbody) return;
            
            Array.from(tbody.children).forEach(row => {
                row.classList.remove('selected');
                const ind = row.querySelector('.row-indicator');
                if (ind) ind.innerHTML = '';
            });
            
            tr.classList.add('selected');
            const ind = tr.querySelector('.row-indicator');
            if (ind) ind.innerHTML = '►';
            
            if (it && it.created_at) {
                const d = new Date(it.created_at);
                const dStr = d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: '2-digit' }) + ' ' + d.toLocaleTimeString('en-US');
                document.getElementById('it_find_added_on').value = dStr;
            } else {
                document.getElementById('it_find_added_on').value = '';
            }
        },


        loadDependencies: async function() {
            try {
                const ts = new Date().getTime();
                const res = await fetch(`api/inventory_transfers.php?action=get_dependencies&_t=${ts}`);
                const json = await res.json();
                
                this.data.locations = json.locations || [];
                this.data.jobs = json.jobs || [];
                this.data.employees = json.employees || [];
                this.data.inventoryItems = json.items || [];

                this.populateSelects();
            } catch (err) { console.error("IT Dependency Load Error:", err); }
        },

        populateSelects: function() {
            const fromLocDropdown = document.getElementById('it_transfer_from_location_dropdown');
            const toLocDropdown = document.getElementById('it_transfer_to_location_dropdown');
            const fromJobDropdown = document.getElementById('it_transfer_from_job_dropdown');
            const toJobDropdown = document.getElementById('it_transfer_to_job_dropdown');
            const empDropdown = document.getElementById('it_employee_dropdown');

            const locHtml = '<div class="custom-select-option" data-value="">Select Option</div>' +
                this.data.locations.map(l => `<div class="custom-select-option" data-value="${l.id}">${l.name}</div>`).join('');
            const jobHtml = '<div class="custom-select-option" data-value="">Select Option</div>' +
                this.data.jobs.map(j => `<div class="custom-select-option" data-value="${j.id}">${j.job_no} - ${j.description || ''}</div>`).join('');
            const empHtml = '<div class="custom-select-option" data-value="">Select Option</div>' +
                this.data.employees.map(e => `<div class="custom-select-option" data-value="${e.id}">${e.name}</div>`).join('');

            if (fromLocDropdown) fromLocDropdown.innerHTML = locHtml;
            if (toLocDropdown) toLocDropdown.innerHTML = locHtml;
            if (fromJobDropdown) fromJobDropdown.innerHTML = jobHtml;
            if (toJobDropdown) toJobDropdown.innerHTML = jobHtml;
            if (empDropdown) empDropdown.innerHTML = empHtml;

            this.setupCustomDropdowns();
            this.syncCustomDropdownTexts();
        },

        setupCustomDropdowns: function() {
            const configs = [
                { inputId: 'it_transfer_from_location', triggerId: 'it_transfer_from_location_trigger', textId: 'it_transfer_from_location_text', dropdownId: 'it_transfer_from_location_dropdown', defaultText: 'Select Option' },
                { inputId: 'it_transfer_from_job_id', triggerId: 'it_transfer_from_job_trigger', textId: 'it_transfer_from_job_text', dropdownId: 'it_transfer_from_job_dropdown', defaultText: 'Select Option' },
                { inputId: 'it_employee_id', triggerId: 'it_employee_trigger', textId: 'it_employee_text', dropdownId: 'it_employee_dropdown', defaultText: 'Select Option' },
                { inputId: 'it_transfer_to_location', triggerId: 'it_transfer_to_location_trigger', textId: 'it_transfer_to_location_text', dropdownId: 'it_transfer_to_location_dropdown', defaultText: 'Select Option' },
                { inputId: 'it_transfer_to_job_id', triggerId: 'it_transfer_to_job_trigger', textId: 'it_transfer_to_job_text', dropdownId: 'it_transfer_to_job_dropdown', defaultText: 'Select Option' }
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

            if (!window._itCustomSelectDocClickBound) {
                window._itCustomSelectDocClickBound = true;
                document.addEventListener('click', (e) => {
                    if (!e.target.closest('#inventoryTransfersContainer .custom-select-wrapper')) {
                        document.querySelectorAll('#inventoryTransfersContainer .custom-select-dropdown').forEach(dd => {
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
            syncOne('it_transfer_from_location', 'it_transfer_from_location_text', 'it_transfer_from_location_dropdown', 'Select Option');
            syncOne('it_transfer_from_job_id', 'it_transfer_from_job_text', 'it_transfer_from_job_dropdown', 'Select Option');
            syncOne('it_employee_id', 'it_employee_text', 'it_employee_dropdown', 'Select Option');
            syncOne('it_transfer_to_location', 'it_transfer_to_location_text', 'it_transfer_to_location_dropdown', 'Select Option');
            syncOne('it_transfer_to_job_id', 'it_transfer_to_job_text', 'it_transfer_to_job_dropdown', 'Select Option');
        },

        setupEventListeners: function() {
            const container = document.getElementById('inventoryTransfersContainer');
            if (!container) return;

            // Clear row selection when clicking outside selector
            container.addEventListener('click', (e) => {
                if (!e.target.closest('.it-row-selector')) {
                    const gridBody = document.querySelector('#it_grid tbody');
                    if (gridBody) {
                        gridBody.querySelectorAll('.it-row-selected').forEach(tr => tr.classList.remove('it-row-selected'));
                    }
                }
            });

            // Grid event delegation
            const gridBody = document.querySelector('#it_grid tbody');
            if (gridBody) {
                gridBody.addEventListener('click', (e) => {
                    if (e.target.classList.contains('it-row-selector')) {
                        gridBody.querySelectorAll('tr').forEach(tr => tr.classList.remove('it-row-selected'));
                        e.target.closest('tr').classList.add('it-row-selected');
                    }
                });

                gridBody.addEventListener('input', (e) => {
                    const row = e.target.closest('tr');
                    if (e.target.classList.contains('it-item-code')) {
                        this.handleItemSearch(e.target);
                    }
                    this.calculateRow(row);
                    this.calculateTotals();
                });

                gridBody.addEventListener('focusin', (e) => {
                    if (e.target.tagName === 'INPUT' && !e.target.readOnly) {
                        e.target.select();
                    }
                    if (e.target.classList.contains('it-item-code')) {
                        this.handleItemSearch(e.target);
                    }
                });

                gridBody.addEventListener('focusout', (e) => {
                    if (e.target.classList.contains('it-item-code')) {
                        setTimeout(() => {
                            const results = document.getElementById('it_item_results');
                            if (results) results.style.display = 'none';
                        }, 200);
                    }
                });

                gridBody.addEventListener('keydown', (e) => {
                    if (e.target.classList.contains('it-grid-input')) {
                        this.handleGridNavigation(e);
                    }
                });
            }

            if (!window._itGlobalDocEventsBound) {
                window._itGlobalDocEventsBound = true;
                document.addEventListener('keydown', (e) => {
                    const cont = document.getElementById('inventoryTransfersContainer');
                    if (!cont || cont.offsetParent === null) return;
                    if (e.ctrlKey && e.key.toLowerCase() === 's') {
                        e.preventDefault();
                        this.saveIT();
                    }
                    
                    if (e.key === 'Delete') {
                        if (e.target.tagName !== 'INPUT' && e.target.tagName !== 'TEXTAREA') {
                            const gridBody = document.querySelector('#it_grid tbody');
                            const activeRow = gridBody ? gridBody.querySelector('.it-row-selected') : null;
                            if (activeRow) {
                                e.preventDefault();
                                const inputs = activeRow.querySelectorAll('input');
                                inputs.forEach(inp => {
                                    inp.value = '';
                                    delete inp.dataset.id;
                                });
                                this.calculateRow(activeRow);
                                this.calculateTotals();
                                activeRow.classList.remove('it-row-selected');
                                inputs[0].focus();
                            }
                        }
                    }
                });

                document.addEventListener('click', (e) => {
                    const results = document.getElementById('it_item_results');
                    if (results && !results.contains(e.target) && !e.target.classList.contains('it-item-code')) {
                        results.style.display = 'none';
                    }
                });
            }

            const cancelCheck = document.getElementById('it_is_cancelled');
            if (cancelCheck) {
                cancelCheck.addEventListener('change', () => this.updateCancellationUI());
            }
        },

        handleItemSearch: function(input) {
            const row = input.closest('tr');
            this.data.activeRowIndex = row.dataset.index;

            const val = input.value;
            let results = document.getElementById('it_item_results');
            if (!results) {
                results = document.createElement('div');
                results.id = 'it_item_results';
                results.className = 'so-suggest-box';
                document.getElementById('it_grid').parentElement.appendChild(results);
            }

            const query = val.trim().toLowerCase();
            let matches = this.data.inventoryItems;
            if (query) {
                matches = matches.filter(item => 
                    (item.item_code && (typeof window.smartSearchMatchWord === 'function' ? window.smartSearchMatchWord(item.item_code.toLowerCase(), query) : item.item_code.toLowerCase().includes(query))) || 
                    (item.item_name && (typeof window.smartSearchMatchWord === 'function' ? window.smartSearchMatchWord(item.item_name.toLowerCase(), query) : item.item_name.toLowerCase().includes(query)))
                );
            }
            const maxLimit = (typeof window.getGridDropdownSettings === 'function' ? window.getGridDropdownSettings().maxRows : 20);
            matches = matches.slice(0, maxLimit);

            if (matches.length === 0) {
                results.style.display = 'none';
                return;
            }

            this.data.suggestIndex = -1;
            results.innerHTML = matches.map((item, idx) => `
                <div class="so-suggest-item" data-index="${idx}" onmousedown="window.ITModule.selectItem(${JSON.stringify(item).replace(/"/g, '&quot;')})" style="padding: 5px 8px; cursor: pointer; font-size: 11.5px; border-bottom: 1px solid #f1f5f9;">
                    <strong class="code" style="color: var(--theme-primary, #1F4E79); font-weight: 800;">${item.item_code}</strong> - ${item.item_name} (${item.unit})
                </div>
            `).join('');

            results.style.display = 'block';
            if (typeof window.positionGridDropdown === 'function') {
                window.positionGridDropdown(results, input);
            } else {
                results.style.width = '600px';
                results.style.zIndex = '9999';
                input.closest('td').appendChild(results);
            }
            
            // Scroll row into view if it's too close to the bottom
            const spaceBelow = window.innerHeight - input.getBoundingClientRect().bottom;
            if (spaceBelow < 150) {
                const container = input.closest('div[style*="overflow: auto"]');
                if (container) {
                    container.scrollBy({ top: 45, behavior: 'smooth' }); // Scroll up by approx 2 rows
                } else {
                    input.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
                }
            }
        },

        handleItemKey: function(e) {
            const results = document.getElementById('it_item_results');
            if (!results || results.style.display === 'none') return false;

            const items = results.querySelectorAll('.so-suggest-item');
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
                if (this.data.suggestIndex > -1) {
                    e.preventDefault();
                    items[this.data.suggestIndex].dispatchEvent(new Event('mousedown'));
                    return true;
                }
            }
            return false;
        },

        selectItem: function(item) {
            const row = document.querySelector(`#it_grid tbody tr[data-index="${this.data.activeRowIndex}"]`);
            if (row) {
                const codeInput = row.querySelector('.it-item-code');
                codeInput.value = item.item_code;
                codeInput.dataset.id = item.id;
                codeInput.dataset.qtyPerPiece = item.qty_per_piece || 0;
                
                row.querySelector('.it-desc').value = item.item_name;
                row.querySelector('.it-unit').value = item.unit || 'Pcs';
                
                const rate = parseFloat(item.purchase_rate || item.sale_rate) || 0;
                row.querySelector('.it-rate').value = rate > 0 ? rate.toFixed(2) : '';
                row.querySelector('.it-pieces').value = '';
                row.querySelector('.it-qty').value = '';
                
                const results = document.getElementById('it_item_results');
                if (results) results.style.display = 'none';
                
                this.calculateRow(row);
                this.calculateTotals();
                
                row.querySelector('.it-pieces').focus();
            }
        },

        calculateRow: function(row) {
            if (!row) return;
            const codeInput = row.querySelector('.it-item-code');
            const piecesInput = row.querySelector('.it-pieces');
            const qtyInput = row.querySelector('.it-qty');
            const rateInput = row.querySelector('.it-rate');
            const amountInput = row.querySelector('.it-amount');
            
            if (!codeInput || !piecesInput || !qtyInput || !rateInput || !amountInput) return;

            const factor = parseFloat(codeInput.dataset.qtyPerPiece) || 0;
            const pieces = parseFloat(piecesInput.value) || 0;
            let qty = parseFloat(qtyInput.value) || 0;
            
            if (pieces > 0 && factor > 0) {
                qty = pieces * factor;
                qtyInput.value = qty.toFixed(4);
            }
            
            const rate = parseFloat(rateInput.value) || 0;
            const amount = qty * rate;
            amountInput.value = amount > 0 ? amount.toFixed(2) : '';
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
            const rows = Array.from(document.querySelectorAll('#it_grid tbody tr'));
            const colIndex = input.closest('td').cellIndex;
            const rowIndex = rows.indexOf(row);
            const gridBody = document.querySelector('#it_grid tbody');
            const suggest = document.getElementById('it_item_results');

            if (input.classList.contains('it-item-code')) {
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
                                const newRows = document.querySelectorAll('#it_grid tbody tr');
                                const firstInput = newRows[newRows.length - 1].querySelector('.it-item-code');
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
            const currentInput = row.cells[colIndex].querySelector('input');
            const currentIdx = inputs.indexOf(currentInput);
            
            // Find next enabled input
            for (let i = currentIdx + 1; i < inputs.length; i++) {
                if (!inputs[i].readOnly && inputs[i].tabIndex !== -1) {
                    return inputs[i];
                }
            }
            return null;
        },

        getPrevInput: function(row, colIndex) {
            const inputs = Array.from(row.querySelectorAll('input'));
            const currentInput = row.cells[colIndex].querySelector('input');
            const currentIdx = inputs.indexOf(currentInput);
            
            // Find previous enabled input
            for (let i = currentIdx - 1; i >= 0; i--) {
                if (!inputs[i].readOnly && inputs[i].tabIndex !== -1) {
                    return inputs[i];
                }
            }
            return null;
        },

        resetForm: async function(full = false) {
            this.data.currentId = null;
            
            document.getElementById('it_date').value = new Date().toISOString().substring(0, 10);
            
            const mainStore = this.data.locations.find(l => l.name === 'Main Store');
            const mainStoreId = mainStore ? mainStore.id : '';
            
            document.getElementById('it_transfer_from_location').value = mainStoreId;
            document.getElementById('it_transfer_to_location').value = mainStoreId;
            document.getElementById('it_transfer_from_job_id').value = '';
            document.getElementById('it_transfer_to_job_id').value = '';
            document.getElementById('it_employee_id').value = '';
            this.syncCustomDropdownTexts();
            document.getElementById('it_remarks').value = '';
            
            document.getElementById('it_is_cancelled').checked = false;
            this.updateCancellationUI();
            
            this.data.is_posted = false;
            this.updatePostedUI();

            const tbody = document.querySelector('#it_grid tbody');
            if (tbody) {
                tbody.innerHTML = '';
                for (let i = 0; i < this.data.gridRows; i++) {
                    this.addRow(i + 1);
                }
            }

            this.calculateTotals();

            if (full) {
                try {
                    const session = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
                    const companyId = session.company_id || 1;
                    const res = await fetch(`api/inventory_transfers.php?action=get_next_serial_no&company_id=${companyId}`);
                    const data = await res.json();
                    document.getElementById('it_sn').value = data.next_no || data.next_sn || 1;
                } catch (err) {
                    console.error('Fetch Next SN Error:', err);
                    document.getElementById('it_sn').value = 1;
                }
            }
        },

        addRow: function(sn) {
            const tbody = document.querySelector('#it_grid tbody');
            if (!tbody) return;

            const tr = document.createElement('tr');
            tr.dataset.index = sn - 1;
            tr.style.height = '20px';

            tr.innerHTML = `
                <td class="it-row-selector" style="text-align: center; font-size: 10px; border: 1px solid #cbd5e0; background: #f8fafc; font-weight: bold; cursor: pointer;">${sn}</td>
                <td class="it-grid-cell">
                    <input type="text" class="it-grid-input it-item-code" autocomplete="off">
                </td>
                <td class="it-grid-cell">
                    <input type="text" class="it-grid-input it-desc">
                </td>
                <td class="it-grid-cell">
                    <input type="text" class="it-grid-input it-pieces num">
                </td>
                <td class="it-grid-cell">
                    <input type="text" class="it-grid-input it-qty num">
                </td>
                <td class="it-grid-cell">
                    <input type="text" class="it-grid-input it-unit" readonly tabindex="-1">
                </td>
                <td class="it-grid-cell">
                    <input type="text" class="it-grid-input it-rate num">
                </td>
                <td class="it-grid-cell">
                    <input type="text" class="it-grid-input it-amount num" readonly tabindex="-1">
                </td>
            `;
            tbody.appendChild(tr);
        },

        calculateTotals: function() {
            let tPieces = 0, tQty = 0, tAmt = 0;
            document.querySelectorAll('#it_grid tbody tr').forEach(tr => {
                this.calculateRow(tr);
                tPieces += parseFloat(tr.querySelector('.it-pieces').value) || 0;
                tQty += parseFloat(tr.querySelector('.it-qty').value) || 0;
                tAmt += parseFloat(tr.querySelector('.it-amount').value) || 0;
            });
            document.getElementById('it_total_pieces').value = tPieces.toFixed(2);
            document.getElementById('it_total_qty').value = tQty.toFixed(4);
            document.getElementById('it_total_amount').value = tAmt.toFixed(2);

            if (window.numberToWords) {
                document.getElementById('it_amount_words').innerText = "Rupees " + window.numberToWords(tAmt) + " only.";
            } else {
                document.getElementById('it_amount_words').innerText = "Rupees " + tAmt.toFixed(2);
            }
        },

        saveIT: async function(silent = false) {
            const data = {
                id: this.data.currentId,
                serial_no: document.getElementById('it_sn').value,
                date: document.getElementById('it_date').value,
                transfer_from_location_id: document.getElementById('it_transfer_from_location').value,
                transfer_to_location_id: document.getElementById('it_transfer_to_location').value,
                transfer_from_job_id: document.getElementById('it_transfer_from_job_id').value,
                transfer_to_job_id: document.getElementById('it_transfer_to_job_id').value,
                employee_id: document.getElementById('it_employee_id').value,
                remarks: document.getElementById('it_remarks').value,
                total_pieces: document.getElementById('it_total_pieces').value,
                total_qty: document.getElementById('it_total_qty').value,
                total_amount: document.getElementById('it_total_amount').value,
                is_cancelled: document.getElementById('it_is_cancelled').checked,
                is_posted: true,
                items: []
            };

            document.querySelectorAll('#it_grid tbody tr').forEach(tr => {
                const codeInput = tr.querySelector('.it-item-code');
                const itemId = codeInput ? codeInput.dataset.id : null;
                if (itemId) {
                    data.items.push({
                        item_id: itemId,
                        description: tr.querySelector('.it-desc').value || '',
                        pieces: tr.querySelector('.it-pieces').value || 0,
                        qty: tr.querySelector('.it-qty').value || 0,
                        rate: tr.querySelector('.it-rate').value || 0,
                        amount: tr.querySelector('.it-amount').value || 0
                    });
                }
            });

            if (data.items.length === 0) { alert("Please add at least one item row to save."); return; }

            try {
                const res = await fetch('api/inventory_transfers.php?action=save', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(data)
                });
                const result = await res.json();
                if (result.status === 'success') {
                    if (!silent) {
                        alert("Inventory Transfer saved successfully!");
                        this.resetForm(true);
                    } else {
                        this.data.currentId = result.id;
                        await this.navigateBySN(data.serial_no);
                    }
                    return true;
                } else {
                    alert("Error: " + result.error);
                    return false;
                }
            } catch (err) { console.error(err); alert("Failed to save Note."); }
        },

        updatePostedUI: function() {
            const btn = document.getElementById('it_btn_post');
            const stamp = document.getElementById('it_posted_stamp');
            if (this.data.is_posted) {
                if (btn) {
                    btn.innerText = 'Unpost';
                    btn.classList.remove('so-btn-info');
                    btn.classList.add('so-btn-cancel');
                }
                if (stamp) stamp.style.display = 'block';
            } else {
                if (btn) {
                    btn.innerText = 'Post';
                    btn.classList.remove('so-btn-cancel');
                    btn.classList.add('so-btn-info');
                }
                if (stamp) stamp.style.display = 'none';
            }
        },

        postIT: async function() {
            if (!this.data.currentId) { alert("Please save the document first."); return; }
            if (document.getElementById('it_is_cancelled').checked) { alert("Cannot post a cancelled document."); return; }
            if (!confirm(`Are you sure you want to ${this.data.is_posted ? 'Unpost' : 'Post'} this note?`)) return;

            try {
                const res = await fetch('api/inventory_transfers.php?action=toggle_post', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ id: this.data.currentId })
                });
                const result = await res.json();
                if (result.status === 'success') {
                    this.data.is_posted = result.is_posted;
                    this.updatePostedUI();
                    alert(`Document successfully ${this.data.is_posted ? 'Posted' : 'Unposted'}.`);
                } else {
                    alert("Error: " + result.error);
                }
            } catch (err) { console.error(err); alert("Request failed."); }
        },

        navigateBySN: async function(sn, dir = '') {
            try {
                let url = `api/inventory_transfers.php?action=fetch&sn=${sn}`;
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
            document.getElementById('it_sn').value = data.serial_no;
            document.getElementById('it_date').value = data.date;
            document.getElementById('it_transfer_from_location').value = data.transfer_from_location_id || '';
            document.getElementById('it_transfer_to_location').value = data.transfer_to_location_id || '';
            document.getElementById('it_transfer_from_job_id').value = data.transfer_from_job_id || '';
            document.getElementById('it_transfer_to_job_id').value = data.transfer_to_job_id || '';
            document.getElementById('it_employee_id').value = data.employee_id || '';
            this.syncCustomDropdownTexts();
            document.getElementById('it_remarks').value = data.remarks || '';
            document.getElementById('it_is_cancelled').checked = (data.is_cancelled == 1);
            this.updateCancellationUI();

            this.data.is_posted = (data.is_posted == 1);
            this.updatePostedUI();

            const tbody = document.querySelector('#it_grid tbody');
            tbody.innerHTML = '';

            if (data.items && data.items.length > 0) {
                data.items.forEach((item, i) => {
                    this.addRow(i + 1);
                    const row = tbody.lastElementChild;
                    
                    const codeInput = row.querySelector('.it-item-code');
                    codeInput.value = item.item_code;
                    codeInput.dataset.id = item.item_id;
                    
                    const invItem = this.data.inventoryItems.find(x => String(x.id) === String(item.item_id));
                    codeInput.dataset.qtyPerPiece = invItem ? (invItem.qty_per_piece || 0) : (item.qty_per_piece || 0);

                    row.querySelector('.it-desc').value = item.description || '';
                    row.querySelector('.it-pieces').value = parseFloat(item.pieces) > 0 ? parseFloat(item.pieces) : '';
                    row.querySelector('.it-qty').value = parseFloat(item.qty).toFixed(4);
                    row.querySelector('.it-unit').value = item.unit || 'Pcs';
                    row.querySelector('.it-rate').value = parseFloat(item.rate).toFixed(2);
                    row.querySelector('.it-amount').value = parseFloat(item.amount).toFixed(2);
                });
            }

            const startPadIdx = data.items ? data.items.length : 0;
            for (let i = startPadIdx; i < this.data.gridRows; i++) {
                this.addRow(i + 1);
            }

            this.calculateTotals();
        },

        deleteIT: async function() {
            if (!this.data.currentId) { alert("No document loaded to delete."); return; }
            if (!confirm("Are you absolutely sure you want to delete this Inventory Transfer?")) return;

            try {
                const currentSN = document.getElementById('it_sn').value;
                const res = await fetch(`api/inventory_transfers.php?action=delete&id=${this.data.currentId}`);
                const result = await res.json();
                if (result.status === 'success') {
                    alert("Deleted successfully!");
                    this.resetForm(false);
                    document.getElementById('it_sn').value = currentSN;
                } else {
                    alert("Delete failed: " + result.error);
                }
            } catch (err) { console.error(err); }
        },

        navigate: async function(dir) {
            const session = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
            const companyId = session.company_id || 1;
            let sn = parseInt(document.getElementById('it_sn').value) || 0;
            
            if (dir === 'prev' && sn === 0) dir = 'last';

            if (dir === 'last') {
                try {
                    const res = await fetch(`api/inventory_transfers.php?action=get_next_serial_no&company_id=${companyId}`);
                    const data = await res.json();
                    sn = (data.next_no || data.next_sn || 2) - 1;
                    dir = undefined;
                } catch(e) { return; }
            } else if (dir === 'this') {
                dir = undefined;
            } else if (sn === 0) {
                if (dir === 'next') {
                    try {
                        const res = await fetch(`api/inventory_transfers.php?action=get_next_serial_no&company_id=${companyId}`);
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
            const isCancelled = document.getElementById('it_is_cancelled').checked;
            const stamp = document.getElementById('it_cancelled_stamp');
            if (stamp) {
                stamp.style.display = isCancelled ? 'block' : 'none';
            }
        },

        findIT: function() {
            const sn = prompt("Enter Serial No to find:");
            if (sn) this.navigateBySN(sn);
        },

        printIT: async function() {
            if (document.querySelectorAll('#it_grid tbody tr').length > 0 && document.querySelector('.it-item-code').value) {
                const saved = await this.saveIT(true);
                if (!saved) return;
            } else if (!this.data.currentId) {
                alert("Please add data and save before printing.");
                return;
            }

            const session = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
            const company = JSON.parse(localStorage.getItem('softifyx_company') || '{}');
            const compName = session.company_name || company.name || 'SOFTIFYX ERP';
            const compAddr = company.address || 'Plot No: 192/8, Road No: L-11, Industrial Estate Gadoon Amazai, Peshawar';
            const compPhone = company.phone || '+92 348 7240256';
            const compEmail = company.email || 'info@seastonepipes.com';
            const logoSrc = document.getElementById('userLogo') ? document.getElementById('userLogo').src : '';
            const printedBy = session.name || session.username || 'Administrator';

            const sn = document.getElementById('it_sn').value;
            const date = document.getElementById('it_date').value;
            const fromLocation = (document.getElementById('it_transfer_from_location')?.value ? document.getElementById('it_transfer_from_location_text')?.textContent : '') || '';
            const toLocation = (document.getElementById('it_transfer_to_location')?.value ? document.getElementById('it_transfer_to_location_text')?.textContent : '') || '';
            const fromJob = (document.getElementById('it_transfer_from_job_id')?.value ? document.getElementById('it_transfer_from_job_text')?.textContent : '') || '';
            const toJob = (document.getElementById('it_transfer_to_job_id')?.value ? document.getElementById('it_transfer_to_job_text')?.textContent : '') || '';
            const employee = (document.getElementById('it_employee_id')?.value ? document.getElementById('it_employee_text')?.textContent : '') || '';
            const remarks = document.getElementById('it_remarks').value;
            const amountWords = document.getElementById('it_amount_words').innerText;

            let itemsHtml = '';
            let tPieces = 0, tQty = 0, tAmt = 0;
            
            document.querySelectorAll('#it_grid tbody tr').forEach((tr, i) => {
                const code = tr.querySelector('.it-item-code')?.value || '';
                if (code) {
                    const desc = tr.querySelector('.it-desc')?.value || '';
                    const pcs = parseFloat(tr.querySelector('.it-pieces')?.value) || 0;
                    const qty = parseFloat(tr.querySelector('.it-qty')?.value) || 0;
                    const unit = tr.querySelector('.it-unit')?.value || 'Pcs';
                    const rate = parseFloat(tr.querySelector('.it-rate')?.value) || 0;
                    const amt = parseFloat(tr.querySelector('.it-amount')?.value) || 0;

                    tPieces += pcs; tQty += qty; tAmt += amt;

                    itemsHtml += `
                        <tr>
                            <td style="text-align:center; border: 1px solid #333; padding: 4px;">${i + 1}</td>
                            <td style="border: 1px solid #333; padding: 4px;">${desc}</td>
                            <td style="text-align:center; border: 1px solid #333; padding: 4px;">${pcs > 0 ? pcs : ''}</td>
                            <td style="text-align:center; border: 1px solid #333; padding: 4px;">${qty > 0 ? qty.toFixed(4) + ' ' + unit : ''}</td>
                            <td style="text-align:right; border: 1px solid #333; padding: 4px;">${rate > 0 ? rate.toFixed(2) : ''}</td>
                            <td style="text-align:right; border: 1px solid #333; padding: 4px;">${amt > 0 ? amt.toFixed(2) : ''}</td>
                        </tr>`;
                }
            });

            const html = `
                <!DOCTYPE html>
                <html>
                <head>
                    <title>Inventory Transfer - ${sn}</title>
                    <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/5.15.4/css/all.min.css">
                    <style>
                        @page { margin: 0; size: auto; }
                        body { font-family: 'Segoe UI', Arial, sans-serif; font-size: 11px; color: #333; line-height: 1.4; margin: 2mm 5mm; padding: 5px; background: white; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
                        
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
                        .box-label { font-weight: bold; width: 120px; display: inline-block; }

                        .grid-table { width: 100%; border-collapse: collapse; margin-bottom: 15px; }
                        .grid-table thead th { border: 1px solid #333; background: #f1f5f9; padding: 6px 4px; text-align: center; font-size: 11px; }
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
                            <div class="invoice-title">INVENTORY TRANSFERS</div>
                            <div class="invoice-type-badge">STORE</div>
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
                            <span style="position: absolute; top: -8px; left: 10px; background: #fff; padding: 0 4px; font-size: 9px; font-weight: bold; color: #1F4E79;">TRANSFER FROM DETAILS</span>
                            <div style="margin-top: 5px;"><span class="box-label">Inventory Location:</span> ${fromLocation}</div>
                            <div><span class="box-label">Job No & Desc:</span> ${fromJob}</div>
                            <div style="margin-top:10px;"><span class="box-label">Employee Ref:</span> ${employee}</div>
                        </div>
                        <div class="info-box">
                            <span style="position: absolute; top: -8px; left: 10px; background: #fff; padding: 0 4px; font-size: 9px; font-weight: bold; color: #1F4E79;">TRANSFER TO DETAILS</span>
                            <div style="margin-top: 5px;"><span class="box-label">Inventory Location:</span> ${toLocation}</div>
                            <div><span class="box-label">Job No & Desc:</span> ${toJob}</div>
                        </div>
                    </div>

                    <table class="grid-table">
                        <thead>
                            <tr>
                                <th style="width:30px;">#</th>
                                <th style="text-align:left;">Item Description</th>
                                <th style="width:60px;">Pieces</th>
                                <th style="width:80px;">Quantity</th>
                                <th style="width:70px;">Rate</th>
                                <th style="width:90px;">Amount</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${itemsHtml}
                        </tbody>
                        <tfoot>
                            <tr style="font-weight: bold; background: #f1f5f9;">
                                <td colspan="2" style="text-align: right; border: 1px solid #333; border-top: 2px solid #333; padding: 6px 4px; font-size: 11px;">TOTALS</td>
                                <td style="text-align: center; border: 1px solid #333; border-top: 2px solid #333; padding: 6px 4px; font-size: 11px;">${tPieces > 0 ? tPieces.toFixed(2) : ''}</td>
                                <td style="text-align: center; border: 1px solid #333; border-top: 2px solid #333; padding: 6px 4px; font-size: 11px;">${tQty > 0 ? tQty.toFixed(4) : ''}</td>
                                <td style="border: 1px solid #333; border-top: 2px solid #333; padding: 6px 4px;"></td>
                                <td style="text-align: right; border: 1px solid #333; border-top: 2px solid #333; padding: 6px 4px; font-size: 11px;">${tAmt > 0 ? tAmt.toFixed(2) : ''}</td>
                            </tr>
                        </tfoot>
                    </table>

                    <div style="margin-bottom: 10px;">
                        <b>Amount in Words:</b> <i style="color: #1F4E79;">${amountWords}</i>
                    </div>
                    <div><b>Remarks:</b> ${remarks}</div>

                    <div class="footer">
                        <table width="100%">
                            <tr>
                                <td width="50%">
                                    <div class="signature-line">Prepared By</div>
                                    <div style="font-size: 9px; margin-top: 5px;">Printed By: ${printedBy}</div>
                                </td>
                                <td width="50%" align="right">
                                    <div class="signature-line" style="margin-left:auto;">Authorized Signatory</div>
                                </td>
                            </tr>
                        </table>
                    </div>
                </body>
                </html>
            `;

            let printFrame = document.getElementById('it_print_frame');
            if (!printFrame) {
                printFrame = document.createElement('iframe');
                printFrame.id = 'it_print_frame';
                printFrame.style.display = 'none';
                document.body.appendChild(printFrame);
            }

            const doc = printFrame.contentWindow.document;
            doc.open();
            doc.write(html);
            doc.close();

            printFrame.contentWindow.focus();
            setTimeout(() => { printFrame.contentWindow.print(); }, 500);
        }
    };
})();








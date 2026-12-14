window.PurchaseSummaryReport = {
    allVendors: [],
    allEmployees: [],
    selectedIndex: -1,

    init: function() {
        const self = window.PurchaseSummaryReport;
        const marker = document.getElementById('ps_tbody');
        if (marker && marker.dataset.psBound === '1') return;
        if (marker) marker.dataset.psBound = '1';
        self.initialized = true;

        // Reset state
        self.selectedIndex = -1;
        document.getElementById('ps_tbody').innerHTML = '';
        self.updateTotals();

        // Bind Checkboxes
        document.getElementById('ps_use_vendor_type').addEventListener('change', function() {
            document.getElementById('ps_vendor_type').disabled = !this.checked;
        });
        document.getElementById('ps_use_vendor').addEventListener('change', function() {
            document.getElementById('ps_vendor_code').disabled = !this.checked;
            document.getElementById('ps_vendor_name').disabled = !this.checked;
            if(!this.checked) {
                document.getElementById('ps_vendor_code').value = '';
                document.getElementById('ps_vendor_name').value = '';
                document.getElementById('ps_vendor_id').value = '';
                document.getElementById('ps_vendor_suggest').style.display = 'none';
            }
        });
        document.getElementById('ps_use_employee').addEventListener('change', function() {
            document.getElementById('ps_employee').disabled = !this.checked;
        });
        document.getElementById('ps_use_date').addEventListener('change', function() {
            document.getElementById('ps_date_from').disabled = !this.checked;
            document.getElementById('ps_date_to').disabled = !this.checked;
        });

        // Bind Buttons & Tax Filter Radios
        document.getElementById('ps_btn_display').addEventListener('click', self.fetchSummary);
        document.querySelectorAll('input[name="ps_tax_filter"]').forEach(r => {
            r.addEventListener('change', () => self.fetchSummary());
        });
        
        document.getElementById('ps_btn_excel').addEventListener('click', () => {
            const tbody = document.getElementById('ps_tbody');
            if (!tbody || tbody.children.length === 0) {
                alert('No data to export.');
                return;
            }

            let csv = 'Invoice No.,Date,Vendor,Amount,Discount,Amount Excl. Tax,Sales Tax,Further Tax,Carriage / Fr.,Amount Incl. Tax\n';

            // Loop through data rows
            const rows = tbody.querySelectorAll('tr');
            rows.forEach(tr => {
                const cells = tr.querySelectorAll('td');
                if (cells.length < 11) return; // skip if not a data row
                
                // Grab text content from columns (skip first column if it's empty space or pointer)
                const invNo = (cells[1].innerText || '').replace(/,/g, '');
                const date = (cells[2].innerText || '').replace(/,/g, '');
                const vendor = (cells[3].innerText || '').replace(/,/g, ' ');
                const amt = (cells[4].innerText || '').replace(/,/g, '');
                const disc = (cells[5].innerText || '').replace(/,/g, '');
                const amtExcl = (cells[6].innerText || '').replace(/,/g, '');
                const stax = (cells[7].innerText || '').replace(/,/g, '');
                const ftax = (cells[8].innerText || '').replace(/,/g, '');
                const carriage = (cells[9].innerText || '').replace(/,/g, '');
                const amtIncl = (cells[10].innerText || '').replace(/,/g, '');

                csv += `${invNo},${date},${vendor},${amt},${disc},${amtExcl},${stax},${ftax},${carriage},${amtIncl}\n`;
            });

            // Append Totals row
            const tAmt = (document.getElementById('ps_tot_amount').innerText || '').replace(/,/g, '');
            const tDisc = (document.getElementById('ps_tot_discount').innerText || '').replace(/,/g, '');
            const tExcl = (document.getElementById('ps_tot_excl').innerText || '').replace(/,/g, '');
            const tStax = (document.getElementById('ps_tot_sales_tax').innerText || '').replace(/,/g, '');
            const tFtax = (document.getElementById('ps_tot_further').innerText || '').replace(/,/g, '');
            const tCarriage = (document.getElementById('ps_tot_carriage').innerText || '').replace(/,/g, '');
            const tIncl = (document.getElementById('ps_tot_incl').innerText || '').replace(/,/g, '');
            
            csv += `,,Totals,${tAmt},${tDisc},${tExcl},${tStax},${tFtax},${tCarriage},${tIncl}\n`;

            // Export logic
            const link = document.createElement('a');
            link.href = 'data:text/csv;charset=utf-8,' + encodeURI(csv);
            link.download = `Purchase_Summary_${new Date().toISOString().slice(0,10)}.csv`;
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
        });

        document.getElementById('ps_btn_print').addEventListener('click', async () => {
            const table = document.getElementById('ps_table');
            const tbody = document.getElementById('ps_tbody');
            if (!tbody || tbody.children.length === 0) {
                alert('No data to print.');
                return;
            }
            const clone = table.cloneNode(true);
            
            // Clean up cloned table for print
            // 1. Header has 11 columns (first is spacer)
            const theadTr = clone.querySelector('thead tr');
            if (theadTr && theadTr.children.length > 0) {
                theadTr.removeChild(theadTr.children[0]);
            }
            
            // 2. Body has 11 columns (only first is spacer)
            clone.querySelectorAll('tbody tr').forEach(tr => {
                if(tr.children.length > 0) tr.removeChild(tr.children[0]);
            });

            // 3. Remove inline widths from all cells
            clone.querySelectorAll('tr').forEach(tr => {
                Array.from(tr.children).forEach(cell => {
                    cell.style.width = ''; // Remove fixed inline widths
                });
            });

            const cloneTbody = clone.querySelector('tbody');
            
            const tRow = document.createElement('tr');
            tRow.style.fontWeight = 'bold';
            tRow.style.background = '#f0f0f0';
            tRow.innerHTML = `
                <td colspan="3" style="text-align:right; padding:4px; border: 1px solid #000;">Totals Rs.</td>
                <td style="text-align:right; padding:4px; border: 1px solid #000;">${document.getElementById('ps_tot_amount').innerText}</td>
                <td style="text-align:right; padding:4px; border: 1px solid #000;">${document.getElementById('ps_tot_discount').innerText}</td>
                <td style="text-align:right; padding:4px; border: 1px solid #000;">${document.getElementById('ps_tot_excl').innerText}</td>
                <td style="text-align:right; padding:4px; border: 1px solid #000;">${document.getElementById('ps_tot_sales_tax').innerText}</td>
                <td style="text-align:right; padding:4px; border: 1px solid #000;">${document.getElementById('ps_tot_further').innerText}</td>
                <td style="text-align:right; padding:4px; border: 1px solid #000;">${document.getElementById('ps_tot_carriage').innerText}</td>
                <td style="text-align:right; padding:4px; border: 1px solid #000;">${document.getElementById('ps_tot_incl').innerText}</td>
            `;
            cloneTbody.appendChild(tRow);

            // Get company details
            const session = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
            const companyId = session.company_id || 1;
            const userName = session.name || session.username || 'User';
            
            // Fetch fresh company data directly from API
            let companyInfo = { name: '', address: '', phone: '', email: '', website: '' };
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
                            website: (data.website || '').trim(),
                        };
                    }
                }
            } catch(e) { console.error('Could not fetch company info for print:', e); }

            const themePrimary = getComputedStyle(document.documentElement).getPropertyValue('--theme-primary').trim() || '#1F4E79';

            const companyName = companyInfo.name || session.company_name || 'SOFTIFYX TECHNOLOGIES';
            const actualLogo = (typeof window.getCompanyLogo === 'function') ? window.getCompanyLogo() : ((typeof logoData !== 'undefined' && logoData) ? logoData : 'assets/logos/logo.png');
            const logoImg = `<img src="${actualLogo}" style="max-height:60px; display:inline-block;">`;
            const baseUrl = window.location.origin + window.location.pathname.replace(/[^/]*$/, '');

            let contactParts = [];
            if (companyInfo.address) contactParts.push(companyInfo.address);
            if (companyInfo.phone)   contactParts.push('Phone: ' + companyInfo.phone);
            if (companyInfo.email)   contactParts.push('Email: ' + companyInfo.email);
            const contactLineText = contactParts.length > 0 ? contactParts.join(' | ') : '';

            const printContent = `<!DOCTYPE html>
            <html>
            <head>
                <title>Purchase Summary</title>
                <base href="${baseUrl}">
                <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/5.15.4/css/all.min.css">
                <style>
                    @page { margin: 0; size: A4; }
                    body { font-family: 'Segoe UI', Arial, sans-serif; font-size: 10px; color: #000; margin: 10mm; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
                    .page-container { padding: 0; position: relative; box-sizing: border-box; }
                    
                    .header-area { display: flex; justify-content: space-between; border-bottom: 2px solid ${themePrimary}; padding-bottom: 10px; margin-bottom: 15px; }
                    .logo-box { width: 100px; height: 100px; display: flex; align-items: center; justify-content: center; }
                    .logo-box img { max-width: 100%; max-height: 100%; object-fit: contain; }
                    
                    .company-info { flex: 1; padding-left: 20px; display: flex; flex-direction: column; justify-content: center; }
                    .company-name { color: ${themePrimary}; font-size: 22px; font-weight: bold; margin: 0 0 10px 0; text-transform: uppercase; }
                    .company-contacts { font-size: 9px; line-height: 1.6; }
                    .company-contacts i { color: ${themePrimary}; width: 12px; text-align: center; margin-right: 3px; }
                    .contact-row { display: flex; align-items: center; gap: 15px; margin-bottom: 4px; }
                    
                    .invoice-badge-area { text-align: right; min-width: 150px; display: flex; flex-direction: column; align-items: flex-end; justify-content: center; }
                    .invoice-title { color: ${themePrimary}; font-size: 14px; font-weight: bold; margin-bottom: 5px; text-transform: uppercase; text-align: right; width: 100%; }
                    
                    table { width: 100%; border-collapse: collapse; font-size: 10px; }
                    th, td { border: 1px solid #000; padding: 4px 4px; }
                    th { background: #f0f0f0; font-weight: bold; }
                    .ps-row-pointer { display: none !important; }
                </style>
            </head>
            <body>
            <div class="page-container">
                <div class="header-area">
                    <div class="logo-box">
                        <img src="${actualLogo}" alt="Logo" onerror="this.style.display='none'">
                    </div>
                    <div class="company-info">
                        <div class="company-name">${companyName}</div>
                        <div class="company-contacts">
                            <div class="contact-row">
                                <span><i class="fas fa-map-marker-alt"></i> ${companyInfo.address || ''}</span>
                            </div>
                            <div class="contact-row">
                                <span><i class="fas fa-phone-alt"></i> ${companyInfo.phone || ''}</span>
                                <span><i class="fas fa-envelope"></i> ${companyInfo.email || ''}</span>
                                ${companyInfo.website ? `<span><i class="fas fa-globe"></i> ${companyInfo.website}</span>` : ''}
                            </div>
                        </div>
                    </div>
                    <div class="invoice-badge-area">
                        <div class="invoice-title">PURCHASE SUMMARY</div>
                    </div>
                </div>
            ${clone.outerHTML}
            <div style="display:flex; justify-content:space-between; color:#777; font-size:9px; margin-top:15px; font-style:italic;">
                <span>Printed by: ${userName}</span>
                <span>Generated: ${new Date().toLocaleString()} | SoftifyX ERP</span>
            </div>
            </div> <!-- End page-container -->
            <script>window.onload = function() { window.print(); window.close(); }</script>
            </body></html>`;

            const printWindow = window.open('', '_blank');
            printWindow.document.write(printContent);
            printWindow.document.close();
        });

        // Keyboard Navigation is now bound globally at the bottom of the script

        // Load Initial Data
        self.loadData();
    },

    loadData: async function() {
        const self = window.PurchaseSummaryReport;
        const session = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
        const companyId = session.company_id || 1;

        // Fetch Vendors
        try {
            const res = await fetch(`api/maintain.php?action=get_vendors&company_id=${companyId}`);
            if(res.ok) self.allVendors = await res.json();
        } catch (e) { console.error('Failed to load vendors', e); }

        // Fetch Vendor Categories
        try {
            const res = await fetch(`api/purchase_summary.php?action=get_vendor_categories&company_id=${companyId}`);
            if(res.ok) {
                const categories = await res.json();
                const typeSelect = document.getElementById('ps_vendor_type');
                typeSelect.innerHTML = '<option value="all">All</option>';
                categories.forEach(cat => {
                    typeSelect.innerHTML += `<option value="${cat.id}">${cat.name}</option>`;
                });
            }
        } catch (e) { console.error('Failed to load vendor categories', e); }

        // Fetch Employees
        try {
            const res = await fetch(`api/maintain.php?action=get_employees&company_id=${companyId}`);
            if(res.ok) {
                self.allEmployees = await res.json();
                const empSelect = document.getElementById('ps_employee');
                empSelect.innerHTML = '<option value="">Select Employee...</option>';
                self.allEmployees.forEach(emp => {
                    const displayStr = emp.code ? `${emp.code} - ${emp.name}` : emp.name;
                    empSelect.innerHTML += `<option value="${emp.id}">${displayStr}</option>`;
                });
            }
        } catch (e) { console.error('Failed to load employees', e); }

        // Set default dates to today
        const today = new Date().toISOString().split('T')[0];
        document.getElementById('ps_date_from').value = today;
        document.getElementById('ps_date_to').value = today;

        self.setupSmartSearch('ps_vendor_code', 'ps_vendor_name', 'ps_vendor_suggest', 'ps_vendor_id');
    },

    setupSmartSearch: function(codeId, nameId, suggestId, hiddenId) {
        const self = window.PurchaseSummaryReport;
        const codeInput = document.getElementById(codeId);
        const nameInput = document.getElementById(nameId);
        const suggest = document.getElementById(suggestId);
        const hiddenInput = document.getElementById(hiddenId);
        
        if (!codeInput || !nameInput || !suggest || !hiddenInput) return;

        let suggestIndex = -1;

        const handleSearch = (val) => {
            if (!val || val.length < 1) { suggest.style.display = 'none'; return; }
            val = val.toLowerCase();
            
            const dataSource = self.allVendors;
            
            const filtered = dataSource.filter(item => {
                const code = String(item.account_code || item.code || item.item_code || '').toLowerCase();
                const name = String(item.account_name || item.name || item.description || item.item_name || '').toLowerCase();
                return code.includes(val) || name.includes(val);
            }).slice(0, 20);

            if (filtered.length > 0) {
                suggestIndex = -1;
                suggest.innerHTML = filtered.map((item, idx) => {
                    const code = item.account_code || item.code || item.item_code || '';
                    const name = item.account_name || item.name || item.description || item.item_name || '';
                    const safeCode = String(code).replace(/"/g, '&quot;').replace(/'/g, '\\\'');
                    const safeName = String(name).replace(/"/g, '&quot;').replace(/'/g, '\\\'');
                    return `
                    <div class="ps-suggest-item" style="padding: 6px 10px; cursor: pointer; font-size: 12px; border-bottom: 1px solid #eee; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; color: #333; background: #fff;" 
                         onmouseover="this.style.background = 'var(--theme-primary, #1F4E79)'; this.style.color='#fff';" 
                         onmouseout="if(!this.classList.contains('active')){ this.style.background='#fff'; this.style.color='#333'; }"
                         onclick="window.PurchaseSummaryReport.selectSuggestion('${codeId}', '${nameId}', '${hiddenId}', '${suggestId}', ${item.id || item.coa_list_id || item.coa_id}, '${safeCode}', '${safeName}')">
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

        codeInput.addEventListener('focus', function() { this.select(); });
        nameInput.addEventListener('focus', function() { this.select(); });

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

        if (!window._psDocClickBound) {
            window._psDocClickBound = true;
            document.addEventListener('click', (e) => {
                const nInp = document.getElementById('ps_vendor_name');
                const cInp = document.getElementById('ps_vendor_code');
                const sug = document.getElementById('ps_vendor_suggest');
                if (sug && (!nInp || !nInp.contains(e.target)) && (!cInp || !cInp.contains(e.target)) && !sug.contains(e.target)) {
                    sug.style.display = 'none';
                    suggestIndex = -1;
                }
            });
        }
    },

    selectSuggestion: function(codeId, nameId, hiddenId, suggestId, id, code, name) {
        document.getElementById(hiddenId).value = id;
        document.getElementById(codeId).value = code;
        document.getElementById(nameId).value = name;
        document.getElementById(suggestId).style.display = 'none';
    },

    fetchSummary: async function() {
        const self = window.PurchaseSummaryReport;
        const session = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
        const companyId = session.company_id || 1;

        const taxFilter = document.querySelector('input[name="ps_tax_filter"]:checked').value;
        const useVendorType = document.getElementById('ps_use_vendor_type').checked;
        const vendorTypeId = useVendorType ? document.getElementById('ps_vendor_type').value : 'all';
        const useVendor = document.getElementById('ps_use_vendor').checked;
        const vendorId = useVendor ? document.getElementById('ps_vendor_id').value : '';
        const useEmployee = document.getElementById('ps_use_employee').checked;
        const employeeId = useEmployee ? document.getElementById('ps_employee').value : '';
        const useDate = document.getElementById('ps_use_date').checked;
        const dateFrom = useDate ? document.getElementById('ps_date_from').value : '';
        const dateTo = useDate ? document.getElementById('ps_date_to').value : '';

        if (useVendor && !vendorId) {
            alert('Please select a valid Vendor from the list.');
            return;
        }

        const tbody = document.getElementById('ps_tbody');
        tbody.innerHTML = '<tr><td colspan="11" style="text-align:center; padding:20px;">Loading data...</td></tr>';
        
        let url = `api/purchase_summary.php?action=get_purchase_summary&company_id=${companyId}&tax_filter=${taxFilter}`;
        if (useVendorType && vendorTypeId !== 'all') url += `&vendor_type_id=${vendorTypeId}`;
        if (vendorId) url += `&vendor_id=${vendorId}`;
        if (employeeId) url += `&employee_id=${employeeId}`;
        if (dateFrom) url += `&date_from=${dateFrom}`;
        if (dateTo) url += `&date_to=${dateTo}`;

        if (self._fetchController) {
            self._fetchController.abort();
        }
        self._fetchController = new AbortController();

        try {
            const res = await fetch(url, { signal: self._fetchController.signal });
            const data = await res.json();
            
            if (data.error) throw new Error(data.error);

            tbody.innerHTML = '';
            let tAmt = 0, tDisc = 0, tExcl = 0, tSales = 0, tFurther = 0, tCarr = 0, tIncl = 0;

            if (data.length === 0) {
                tbody.innerHTML = '<tr><td colspan="11" style="text-align:center; padding:20px;">No records found.</td></tr>';
                self.updateTotals();
                return;
            }

            data.forEach((row, index) => {
                tAmt += parseFloat(row.amount) || 0;
                tDisc += parseFloat(row.discount) || 0;
                tExcl += parseFloat(row.amount_excl_tax) || 0;
                tSales += parseFloat(row.sales_tax) || 0;
                tFurther += parseFloat(row.further_tax) || 0;
                tCarr += parseFloat(row.carriage_freight) || 0;
                tIncl += parseFloat(row.amount_incl_tax) || 0;

                const tr = document.createElement('tr');
                tr.setAttribute('data-index', index);
                tr.setAttribute('data-serial', row.invoice_no);
                
                tr.innerHTML = `
                    <td style="text-align: center;"><span class="ps-row-pointer"></span></td>
                    <td>${row.invoice_no}</td>
                    <td>${row.invoice_date}</td>
                    <td title="${row.vendor_name || ''}">${row.vendor_name || ''}</td>
                    <td style="text-align:right;">${self.formatNumber(row.amount)}</td>
                    <td style="text-align:right;">${self.formatNumber(row.discount)}</td>
                    <td style="text-align:right;">${self.formatNumber(row.amount_excl_tax)}</td>
                    <td style="text-align:right;">${self.formatNumber(row.sales_tax)}</td>
                    <td style="text-align:right;">${self.formatNumber(row.further_tax)}</td>
                    <td style="text-align:right;">${self.formatNumber(row.carriage_freight)}</td>
                    <td style="text-align:right;">${self.formatNumber(row.amount_incl_tax)}</td>
                `;

                tr.addEventListener('click', () => {
                    self.selectedIndex = index;
                    self.updateRowHighlight();
                });

                tr.addEventListener('dblclick', () => {
                    const sn = parseInt(row.invoice_no);
                    const invUrl = row.id
                        ? `api/purchases.php?action=get_invoice&id=${row.id}&company_id=${companyId}`
                        : `api/purchases.php?action=get_invoice&serial_no=${sn}&company_id=${companyId}`;
                    const initCb = async () => {
                        try {
                            if (window.PIModule && window.PIModule.init) await window.PIModule.init();
                            const invoiceRes = await fetch(invUrl);
                            if(invoiceRes.ok) {
                                const invData = await invoiceRes.json();
                                if(invData && !invData.error && window.PIModule && window.PIModule.loadInvoiceData) {
                                    window.PIModule.loadInvoiceData(invData);
                                    
                                    // Failsafe: Ensure form is fully editable after load (unless explicitly readonly)
                                    setTimeout(() => {
                                        const popup = document.getElementById('modularPopup');
                                        if(popup) {
                                            popup.querySelectorAll('input, select, textarea').forEach(el => {
                                                if(el.disabled && !el.hasAttribute('readonly') && !el.classList.contains('editor-check')) {
                                                    el.disabled = false;
                                                    el.style.backgroundColor = '';
                                                    el.style.cursor = '';
                                                }
                                            });
                                        }
                                    }, 200);
                                }
                            }
                        } catch(e) { console.error('Error auto-loading Purchase Invoice:', e); }
                    };
                    window.openModularPopup('Navigation/Purchases/purchase_invoice.html', 'fa-file-invoice-dollar', 'Purchase Invoice', initCb, 'Purchase Invoice', true, true);
                });

                tbody.appendChild(tr);
            });

            self.updateTotals(tAmt, tDisc, tExcl, tSales, tFurther, tCarr, tIncl);
            self.selectedIndex = -1;

        } catch (e) {
            if (e.name === 'AbortError') return;
            console.error('Fetch error:', e);
            tbody.innerHTML = `<tr><td colspan="11" style="text-align:center; padding:20px; color:red;">Error loading data: ${e.message}</td></tr>`;
            self.updateTotals();
        }
    },

    handleKeydown: function(e) {
        const self = window.PurchaseSummaryReport;
        const tbody = document.getElementById('ps_tbody');
        if (!tbody || tbody.innerHTML === '' || tbody.children.length === 0) return;
        
        // Ensure we are in the module (rough check if it's visible)
        if (!document.getElementById('ps_table').offsetParent) return;
        // Don't hijack if user is typing in inputs
        if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT' || e.target.tagName === 'TEXTAREA') return;

        const rows = tbody.querySelectorAll('tr[data-index]');
        if (rows.length === 0) return;

        if (e.key === 'ArrowDown') {
            e.preventDefault();
            self.selectedIndex = self.selectedIndex < 0 ? 0 : Math.min(self.selectedIndex + 1, rows.length - 1);
            self.updateRowHighlight();
        } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            self.selectedIndex = self.selectedIndex <= 0 ? 0 : self.selectedIndex - 1;
            self.updateRowHighlight();
        } else if (e.key === 'Enter' && self.selectedIndex >= 0) {
            e.preventDefault();
            const tr = tbody.querySelector(`tr[data-index="${self.selectedIndex}"]`);
            if (tr) {
                // Trigger double click logic
                const event = new MouseEvent('dblclick', {
                    view: window,
                    bubbles: true,
                    cancelable: true
                });
                tr.dispatchEvent(event);
            }
        }
    },

    updateRowHighlight: function() {
        const self = window.PurchaseSummaryReport;
        const tbody = document.getElementById('ps_tbody');
        const rows = tbody.querySelectorAll('tr');
        rows.forEach((row, index) => {
            if (index === self.selectedIndex) {
                row.classList.add('selected');
                row.scrollIntoView({ block: 'nearest' });
            } else {
                row.classList.remove('selected');
            }
        });
    },

    updateTotals: function(amt=0, disc=0, excl=0, sales=0, further=0, carr=0, incl=0) {
        const self = window.PurchaseSummaryReport;
        document.getElementById('ps_tot_amount').textContent = self.formatNumber(amt);
        document.getElementById('ps_tot_discount').textContent = self.formatNumber(disc);
        document.getElementById('ps_tot_excl').textContent = self.formatNumber(excl);
        document.getElementById('ps_tot_sales_tax').textContent = self.formatNumber(sales);
        document.getElementById('ps_tot_further').textContent = self.formatNumber(further);
        document.getElementById('ps_tot_carriage').textContent = self.formatNumber(carr);
        document.getElementById('ps_tot_incl').textContent = self.formatNumber(incl);
    },

    formatNumber: function(num) {
        if (!num) return '0.00';
        return parseFloat(num).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    }
};

// Bind Keyboard Navigation for the table GLOBALLY just ONCE to avoid duplication across script reloads
if (!window._globalPsKeydownBound) {
    document.addEventListener('keydown', function(e) {
        if (window.PurchaseSummaryReport && typeof window.PurchaseSummaryReport.handleKeydown === 'function') {
            window.PurchaseSummaryReport.handleKeydown(e);
        }
    });
    window._globalPsKeydownBound = true;
}

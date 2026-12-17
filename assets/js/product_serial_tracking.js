window.ProductSerialTracking = {
    records: [],
    selectedIndex: -1,
    isKeydownBound: false,

    getLocalDateStr: function() {
        const d = new Date();
        return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    },

    escapeHtml: function(str) {
        return String(str == null ? '' : str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;');
    },

    formatDate: function(d) {
        if (!d) return '';
        const parts = String(d).split('-');
        if (parts.length === 3) return `${parts[2]}-${parts[1]}-${parts[0]}`;
        return d;
    },

    init: function() {
        const self = window.ProductSerialTracking;
        self.records = [];
        self.selectedIndex = -1;

        const input = document.getElementById('pst_serial_no');
        if (input) {
            if (!input.dataset.bound) {
                input.dataset.bound = '1';
                input.addEventListener('keydown', (e) => {
                    if (e.key === 'Enter') {
                        e.preventDefault();
                        self.search();
                    }
                });
            }
            setTimeout(() => input.focus(), 100);
        }

        const tbody = document.getElementById('pst_tbody');
        if (tbody && !tbody.dataset.bound) {
            tbody.dataset.bound = '1';
            tbody.addEventListener('click', (e) => {
                const tr = e.target.closest('tr[data-idx]');
                if (tr) self.selectRow(parseInt(tr.dataset.idx, 10));
            });
        }

        if (!self.isKeydownBound) {
            self.isKeydownBound = true;
            document.addEventListener('keydown', self.handleKeyDown);
        }
    },

    selectRow: function(index, scroll = true) {
        const self = window.ProductSerialTracking;
        if (index < 0 || index >= self.records.length) return;
        self.selectedIndex = index;

        const tbody = document.getElementById('pst_tbody');
        if (!tbody) return;
        tbody.querySelectorAll('tr[data-idx]').forEach((r, idx) => {
            if (idx === index) {
                r.classList.add('selected');
                if (scroll) r.scrollIntoView({ block: 'nearest' });
            } else {
                r.classList.remove('selected');
            }
        });
    },

    handleKeyDown: function(e) {
        const self = window.ProductSerialTracking;
        const root = document.getElementById('pst_root');
        if (!root || !root.offsetParent || self.records.length === 0) return;
        if (['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName)) return;

        const maxIdx = self.records.length - 1;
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
        self.selectRow(nextIdx, true);
    },

    search: async function() {
        const self = window.ProductSerialTracking;
        const serialNo = document.getElementById('pst_serial_no').value.trim();
        const tbody = document.getElementById('pst_tbody');
        const loading = document.getElementById('pst_loading');
        const emptyMsg = document.getElementById('pst_empty');

        if (!serialNo) {
            alert('Please enter a Serial No. to search.');
            return;
        }

        tbody.innerHTML = '';
        self.records = [];
        self.selectedIndex = -1;
        emptyMsg.style.display = 'none';
        loading.style.display = 'block';

        const session = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
        const companyId = session.company_id || 1;

        try {
            const res = await fetch(`api/product_serial_tracking.php?action=search&company_id=${encodeURIComponent(companyId)}&serial_no=${encodeURIComponent(serialNo)}`);
            const data = await res.json();
            loading.style.display = 'none';

            if (data.status === 'success' && Array.isArray(data.records) && data.records.length > 0) {
                self.records = data.records;
                tbody.innerHTML = data.records.map((rec, idx) => `
                    <tr data-idx="${idx}">
                        <td style="text-align: center;"><span class="pst-row-pointer"></span></td>
                        <td>${self.escapeHtml(rec.tran_no)}</td>
                        <td style="text-align: center;">${self.escapeHtml(self.formatDate(rec.date))}</td>
                        <td>${self.escapeHtml(rec.item_code)}</td>
                        <td title="${self.escapeHtml(rec.item_name)}">${self.escapeHtml(rec.item_name)}</td>
                        <td title="${self.escapeHtml(rec.party_name)}">${self.escapeHtml(rec.party_name)}</td>
                        <td title="${self.escapeHtml(rec.address)}">${self.escapeHtml(rec.address)}</td>
                        <td>${self.escapeHtml(rec.telephone)}</td>
                    </tr>
                `).join('');
                self.selectRow(0, false);
            } else {
                emptyMsg.style.display = 'block';
            }
        } catch (err) {
            loading.style.display = 'none';
            alert('Error fetching data: ' + err.message);
        }
    },

    exportExcel: function() {
        const self = window.ProductSerialTracking;
        if (!self.records || self.records.length === 0) {
            alert('No data to export.');
            return;
        }

        const headers = ['Tran. No.', 'Date', 'Item Code', 'Item Name', 'Party Name', 'Address', 'Telephone'];
        const csvEsc = (v) => `"${String(v == null ? '' : v).replace(/"/g, '""')}"`;

        const lines = [headers.map(csvEsc).join(',')];
        self.records.forEach(r => {
            lines.push([
                r.tran_no || '',
                self.formatDate(r.date),
                r.item_code || '',
                r.item_name || '',
                r.party_name || '',
                r.address || '',
                r.telephone || ''
            ].map(csvEsc).join(','));
        });

        const blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `Product_Serial_Tracking_${self.getLocalDateStr()}.csv`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    },

    printReport: async function() {
        const self = window.ProductSerialTracking;
        if (!self.records || self.records.length === 0) {
            alert('No data to print.');
            return;
        }

        const session = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
        const companyId = session.company_id || 1;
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
        } catch (e) {}

        const companyName = companyInfo.name || session.company_name || 'SOFTIFYX TECHNOLOGIES';
        const actualLogo = (typeof window.getCompanyLogo === 'function')
            ? window.getCompanyLogo()
            : ((typeof logoData !== 'undefined' && logoData) ? logoData : 'assets/logos/logo.png');
        const baseUrl = window.location.origin + window.location.pathname.replace(/[^/]*$/, '');
        const serialNo = document.getElementById('pst_serial_no')?.value.trim() || '';

        const rowsHtml = self.records.map(r => `
            <tr>
                <td>${self.escapeHtml(r.tran_no)}</td>
                <td style="text-align:center;">${self.escapeHtml(self.formatDate(r.date))}</td>
                <td>${self.escapeHtml(r.item_code)}</td>
                <td>${self.escapeHtml(r.item_name)}</td>
                <td>${self.escapeHtml(r.party_name)}</td>
                <td>${self.escapeHtml(r.address)}</td>
                <td>${self.escapeHtml(r.telephone)}</td>
            </tr>
        `).join('');

        const printContent = `<!DOCTYPE html>
        <html>
        <head>
            <title>Product Serial Tracking</title>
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
                .invoice-badge-area { text-align: right; min-width: 170px; display: flex; flex-direction: column; align-items: flex-end; justify-content: center; }
                .invoice-title { color: ${themeColor}; font-size: 12px; font-weight: bold; text-transform: uppercase; }
                table { width: 100%; border-collapse: collapse; font-size: 9px; }
                th, td { border: 1px solid #cbd5e1; padding: 3px 4px; }
                th { background: ${themeColor}; color: #fff; font-weight: bold; text-transform: uppercase; }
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
                    <div class="invoice-title">Product Serial Tracking</div>
                </div>
            </div>
            <div style="margin-bottom:8px; font-weight:bold; font-size:10px; color:#334155;">Serial No.: ${self.escapeHtml(serialNo)}</div>
            <table>
                <thead>
                    <tr>
                        <th style="text-align:left;">Tran. No.</th>
                        <th style="text-align:center;">Date</th>
                        <th style="text-align:left;">Item Code</th>
                        <th style="text-align:left;">Item Name</th>
                        <th style="text-align:left;">Party Name</th>
                        <th style="text-align:left;">Address</th>
                        <th style="text-align:left;">Telephone</th>
                    </tr>
                </thead>
                <tbody>${rowsHtml}</tbody>
            </table>
            <div style="display:flex; justify-content:space-between; color:#64748b; font-size:9px; margin-top:12px; font-style:italic;">
                <span>Printed by: ${self.escapeHtml(session.name || session.username || 'User')}</span>
                <span>Generated: ${new Date().toLocaleString()} | SoftifyX ERP</span>
            </div>
            <script>window.onload = function() { window.print(); window.close(); }</script>
        </body>
        </html>`;

        const win = window.open('', '_blank');
        win.document.write(printContent);
        win.document.close();
        win.focus();
    }
};

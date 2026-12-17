/**
 * Softifyx ERP - Bilingual User Guide & Operator Manual (English & Urdu)
 * Covers all modules, database workflows, FBR Digital Invoicing, Production, POS & Reports.
 */
(function() {
    const LANG_STORAGE_KEY = 'softifyx_user_guide_lang';

    const UI_STRINGS = {
        en: {
            dir: 'ltr',
            title: 'Softifyx ERP — Complete User Guide & Operator Manual',
            subtitle: 'Step-by-step guide covering all Accounts, Pipe Inventory, FBR Digital Invoicing, Production, POS & Financial Reports',
            printBtn: 'Print Guide / Save PDF',
            searchPlaceholder: 'Search any screen, feature, or rule (e.g. FBR, Negative Stock, Closing, WIP, POS, JV)...',
            clearBtn: 'Clear',
            expandAllBtn: 'Expand All',
            collapseAllBtn: 'Collapse All',
            showAllBtn: 'All Sections',
            footerNote: 'For technical assistance, rights management, or database backups, contact your System Administrator.',
            noMatch: 'No matching guide section found for your search.'
        },
        ur: {
            dir: 'rtl',
            title: 'سافٹیفکس ERP — مکمل یوزر گائیڈ اور آپریٹر مینوئل',
            subtitle: 'اکاؤنٹس، پائپ انوینٹری، ایف بی آر ڈیجیٹل انوائس، پروڈکشن، POS اور مالیاتی رپورٹس کی مکمل رہنمائی',
            printBtn: 'پرنٹ گائیڈ / Save PDF',
            searchPlaceholder: 'کوئی بھی فیچر یا اصول تلاش کریں (مثلاً FBR, Negative Stock, Closing, WIP, POS, JV)...',
            clearBtn: 'صاف کریں',
            expandAllBtn: 'سب کھولیں',
            collapseAllBtn: 'سب بند کریں',
            showAllBtn: 'تمام حصے',
            footerNote: 'کسی بھی تکنیکی مدد، یوزر رائٹس یا ڈیٹا بیس بیک اپ کے لیے سسٹم ایڈمنسٹریٹر سے رابطہ فرمائیں۔',
            noMatch: 'آپ کی تلاش کے مطابق کوئی سیکشن نہیں ملا۔'
        }
    };

    function card(title, bodyHtml, accent = 'var(--theme-primary, #1F4E79)', bg = '#ffffff') {
        return `
            <div class="ug-card" style="background:${bg}; border:1px solid #cbd5e1; border-radius:10px; margin-bottom:10px; border-inline-start:4px solid ${accent}; box-shadow:0 1px 2px rgba(0,0,0,0.04); overflow:hidden;">
                <div class="ug-card-hdr" onclick="window.ERPUserGuideModule && window.ERPUserGuideModule.toggleCard(this)" role="button" tabindex="0" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();window.ERPUserGuideModule.toggleCard(this);}" style="padding:12px 16px; cursor:pointer; display:flex; align-items:center; justify-content:space-between; gap:10px; user-select:none; background:rgba(248,250,252,0.7);">
                    <h4 style="margin:0; color:${accent}; font-size:14.5px; font-weight:800;">${title}</h4>
                    <span class="ug-chevron" style="color:${accent}; font-size:12.5px; transition:transform 0.18s; transform:rotate(-90deg); flex-shrink:0;"><i class="fas fa-chevron-down"></i></span>
                </div>
                <div class="ug-card-body" style="display:none; padding:10px 16px 14px 16px; border-top:1px solid #e2e8f0; font-size:13.5px; line-height:1.75; color:#334155;">${bodyHtml}</div>
            </div>
        `;
    }

    function callout(icon, title, text, type = 'info') {
        const palettes = {
            info: { bg: '#eff6ff', border: '#bfdbfe', color: '#1e40af' },
            warn: { bg: '#fffbeb', border: '#fde68a', color: '#92400e' },
            danger: { bg: '#fef2f2', border: '#fecaca', color: '#991b1b' },
            success: { bg: '#f0fdf4', border: '#bbf7d0', color: '#166534' }
        };
        const p = palettes[type] || palettes.info;
        return `
            <div style="background:${p.bg}; border:1px solid ${p.border}; color:${p.color}; border-radius:8px; padding:12px 15px; margin-top:10px; font-size:13px; line-height:1.65;">
                <strong><i class="fas ${icon}"></i> ${title}:</strong> ${text}
            </div>
        `;
    }

    function ltr(txt) {
        return `<span dir="ltr" style="unicode-bidi:isolate; font-weight:600;">${txt}</span>`;
    }

    const SECTIONS = [
        {
            id: 'tab-intro',
            icon: 'fa-home',
            enTitle: '1. Overview & Shortcuts',
            urTitle: '1. تعارف اور شارٹ کٹس',
            enHtml: `
                ${card('System Architecture & Core Accounting Principles', `
                    <p style="margin:0 0 10px;"><strong>Softifyx ERP</strong> is a double-entry manufacturing, wholesale trading, and FBR fiscal compliance system built specifically for <strong>uPVC Pipe &amp; Fitting</strong> industries. Every posted invoice, voucher, or factory production note automatically updates General Ledger (${ltr('COA')}), Party Balances, Inventory (${ltr('CTN / PCS / KGS')}), and Financial Statements in real time.</p>
                    <div style="display:grid; grid-template-columns:repeat(auto-fit,minmax(250px,1fr)); gap:12px;">
                        <div style="background:#f8fafc; border:1px solid #cbd5e1; border-radius:8px; padding:12px;">
                            <strong style="color:#0369a1;"><i class="fas fa-keyboard"></i> Essential Keyboard Shortcuts</strong>
                            <ul style="margin:6px 0 0; padding-inline-start:18px;">
                                <li><strong>${ltr('Enter')}:</strong> Move cleanly to the next grid cell / input field.</li>
                                <li><strong>${ltr('F2')} / Search:</strong> Instantly open party or item lookup dropdowns.</li>
                                <li><strong>${ltr('Ctrl + S')}:</strong> Quick save on supported voucher and invoice forms.</li>
                                <li><strong>${ltr('Ctrl + P')}:</strong> Print active invoice, voucher, or report.</li>
                            </ul>
                        </div>
                        <div style="background:#f8fafc; border:1px solid #cbd5e1; border-radius:8px; padding:12px;">
                            <strong style="color:#047857;"><i class="fas fa-building"></i> Multi-Company, Branches &amp; Mobile App</strong>
                            <ul style="margin:6px 0 0; padding-inline-start:18px;">
                                <li>Supports multiple companies, branches, financial years, and currencies.</li>
                                <li><strong>Mobile View:</strong> Includes dedicated 6-module Quick Access cards (${ltr('Cash Payment, Cash Receipt, Account Ledger, Inventory Balance, Production Note, Material Issue')}) on phones.</li>
                                <li><strong>Tax vs Non-Tax Mode:</strong> Controls whether GST/Further Tax or Excl-Tax valuation applies across ledgers and closing stock.</li>
                            </ul>
                        </div>
                    </div>
                `, '#1e3a8a')}
                ${callout('fa-lightbulb', 'Best Practice', 'Always configure Financial Year, Company Logo/NTN/STRN, and Inventory Movement Settings before entering daily transactions.', 'info')}
            `,
            urHtml: `
                ${card('سسٹم کا تعارف اور بنیادی اصول', `
                    <p style="margin:0 0 10px;"><strong>سافٹیفکس ${ltr('ERP')}</strong> پائپ و فٹنگ مینوفیکچرنگ اور ہول سیل کاروبار کے لیے ایک مکمل ${ltr('Double-Entry Accounting')} اور ${ltr('FBR')} کمپلائنس سافٹ ویئر ہے۔ ہر انوائس، واؤچر یا پروڈکشن انٹری خودکار طریقے سے لیجر، پارٹی بیلنس، اسٹاک (${ltr('CTN / PCS / KGS')}) اور بیلنس شیٹ کو فوری اپڈیٹ کرتی ہے۔</p>
                    <div style="display:grid; grid-template-columns:repeat(auto-fit,minmax(250px,1fr)); gap:12px;">
                        <div style="background:#f8fafc; border:1px solid #cbd5e1; border-radius:8px; padding:12px;">
                            <strong style="color:#0369a1;"><i class="fas fa-keyboard"></i> اہم کی بورڈ شارٹ کٹس</strong>
                            <ul style="margin:6px 0 0; padding-inline-start:18px;">
                                <li><strong>${ltr('Enter')}:</strong> اگلے خانے میں جانے کے لیے۔</li>
                                <li><strong>${ltr('F2')} / کلک:</strong> آئٹم یا پارٹی لسٹ فوری کھولنے کے لیے۔</li>
                                <li><strong>${ltr('Ctrl + S')}:</strong> انوائس یا واؤچر جلدی سیو کرنے کے لیے۔</li>
                                <li><strong>${ltr('Ctrl + P')}:</strong> موجودہ بل یا رپورٹ پرنٹ کرنے کے لیے۔</li>
                            </ul>
                        </div>
                        <div style="background:#f8fafc; border:1px solid #cbd5e1; border-radius:8px; padding:12px;">
                            <strong style="color:#047857;"><i class="fas fa-building"></i> ملٹی کمپنی اور موبائل ویو</strong>
                            <ul style="margin:6px 0 0; padding-inline-start:18px;">
                                <li>ایک سے زائد کمپنیاں، برانچز اور فنانشل ایئر مینج کرنے کی سہولت۔</li>
                                <li><strong>موبائل ویو:</strong> فون پر 6 اہم ماڈیولز (${ltr('Cash Payment, Cash Receipt, Account Ledger, Inventory Balance, Production Note, Material Issue')}) کے کوئیک بٹن دستیاب ہیں۔</li>
                                <li><strong>ٹیکس / نان ٹیکس موڈ:</strong> سسٹم سیٹنگز کے مطابق رپورٹنگ اور اسٹاک ویلیو ایشن۔</li>
                            </ul>
                        </div>
                    </div>
                `, '#1e3a8a')}
                ${callout('fa-lightbulb', 'اہم مشورہ', 'روزانہ کا کام شروع کرنے سے پہلے فنانشل ایئر، کمپنی لوگو/این ٹی این اور انوینٹری موومنٹ سیٹنگز لازمی سیٹ کر لیں۔', 'info')}
            `
        },
        {
            id: 'tab-maintain',
            icon: 'fa-cogs',
            enTitle: '2. Maintain & Policies',
            urTitle: '2. مینٹین اور پالیسیاں',
            enHtml: `
                ${card('Chart of Accounts, Services & Opening Balances', `
                    <ul style="margin:0; padding-inline-start:20px;">
                        <li><strong>Chart of Accounts (${ltr('coa_main, coa_sub, coa_list')}):</strong> 3-level hierarchy (${ltr('Main → Sub → Detail Account')}) for Assets, Liabilities, Equity, Revenue, Cost of Sales, and Expenses. Accounts with posted transactions cannot be deleted.</li>
                        <li><strong>Chart of Services (${ltr('serv_categories, serv_items')}):</strong> Maintain non-inventory service heads such as freight, cutting, or installation charges.</li>
                        <li><strong>Opening Balances &amp; Import Wizard:</strong> Enter initial Party/GL balances (${ltr('coa_opening_balances')}), Stock balances (${ltr('inv_opening_balances')}), Pending Customer/Vendor bills, or bulk import via ${ltr('Import Opening Balances Wizard')}.</li>
                    </ul>
                `, '#0369a1')}
                ${card('Customers, Vendors, Employees, Drivers & Jobs', `
                    <ul style="margin:0; padding-inline-start:20px;">
                        <li><strong>Customers &amp; Regions (${ltr('customers, regions, sub_regions, buyer_types, customer_types_tax')}):</strong> Store CNIC, NTN, STRN, credit terms, tax exemption status, and region/territory mapping for FBR and recovery reports.</li>
                        <li><strong>Vendors / Suppliers (${ltr('vendors')}):</strong> Manage raw-material &amp; fitting suppliers with opening payable balances.</li>
                        <li><strong>Bank Accounts, Employees, Drivers &amp; Jobs:</strong> Maintain company bank ledgers (${ltr('bank_accounts')}), staff directory (${ltr('employees')}), vehicle drivers (${ltr('drivers')}), project/batch job cards (${ltr('job_cards')}), and <strong>Business Sectors</strong> (${ltr('business_sectors')}) for sector-wise filtering and reporting.</li>
                    </ul>
                `, '#0284c7')}
                ${card('Pipe & Fitting Inventory Catalog & Pricing Setup', `
                    <ul style="margin:0; padding-inline-start:20px;">
                        <li><strong>3-Level Inventory Tree (${ltr('inv_main_categories → inv_sub_categories → inv_items')}):</strong> Define Category Type (${ltr('Pipes / Fitting / Raw Material / General')}), Sub Type (${ltr('PVC / PPRC / HDPE')}), Unit, Weight per Pc (${ltr('KG')}), Pipe Length (${ltr('Feet / Mtr')}), and Carton Size (${ltr('Pcs/Ctn')}).</li>
                        <li><strong>Master Attributes:</strong> Dedicated Maintain forms for <em>Inventory Brands, Locations/Godowns, Sizes, Lengths, Classes, Fitting Types, Signs, and HS Codes</em>.</li>
                        <li><strong>Price, Tax &amp; Costing Rules:</strong> Set item selling/purchase rates (${ltr('item_price_settings, price_revisions, customer_item_prices')}), GST tax rates, minimum Reorder Levels (${ltr('order_qty')}), and Inventory Cost Method.</li>
                    </ul>
                `, '#047857')}
                ${card('Inventory Movement, Negative Stock & Closing Policies', `
                    <ul style="margin:0; padding-inline-start:20px;">
                        <li><strong>Inwards / Outwards Source:</strong> Choose whether stock increases via <em>Purchases</em> or <em>Inward Gate Passes</em>, and decreases via <em>Sale Invoices</em>, <em>Delivery Challans</em>, or <em>Outward Gate Passes</em>.</li>
                        <li><strong>Negative Stock Control Policy (Inventory Safety):</strong>
                            <ul>
                                <li><strong>${ltr('Allow')}:</strong> Saves without stock warning.</li>
                                <li><strong>${ltr('Warning Alert')}:</strong> Shows a confirmation warning with live available stock before saving (${ltr('Yes / Cancel')}).</li>
                                <li><strong>${ltr('Strict Block')}:</strong> Prevents saving any outgoing document when stock goes negative across Sale Invoice, Challan, OGP, and MIN.</li>
                            </ul>
                        </li>
                        <li><strong>Inventory Closing Policy:</strong> Switch between ${ltr('Continuous Live Stock')}, ${ltr('Monthly Stock Closing & Rollover')}, or ${ltr('Annual Closing Only')}.</li>
                        <li><strong>Voucher Posting Preferences:</strong> Control auto-posting vs draft/manual approval rules for invoices and vouchers across modules.</li>
                    </ul>
                `, '#b45309', '#fffbeb')}
            `,
            urHtml: `
                ${card('چارٹ آف اکاؤنٹس، سروسز اور اوپننگ بیلنس', `
                    <ul style="margin:0; padding-inline-start:20px;">
                        <li><strong>چارٹ آف اکاؤنٹس (${ltr('coa_main → coa_sub → coa_list')}):</strong> ایسٹس، لائبلٹیز، کیپیٹل، آمدن اور اخراجات کا تین لیول کا ڈھانچہ۔ جن کھاتوں میں انٹری ہو چکی ہو وہ ڈیلیٹ نہیں ہو سکتے۔</li>
                        <li><strong>چارٹ آف سروسز (${ltr('serv_items')}):</strong> کرایہ، لیبر یا نان اسٹاک سروس چارجز کے لیے۔</li>
                        <li><strong>اوپننگ بیلنس اور امپورٹ وزرڈ:</strong> پارٹی کھاتوں (${ltr('coa_opening_balances')})، گودام اسٹاک (${ltr('inv_opening_balances')})، پینڈنگ بلز یا ایکسل کے ذریعے بلک اوپننگ بیلنس داخل کریں۔</li>
                    </ul>
                `, '#0369a1')}
                ${card('کسٹمرز، سپلائرز، ملازمین، ڈرائیورز اور جاب کارڈز', `
                    <ul style="margin:0; padding-inline-start:20px;">
                        <li><strong>کسٹمرز اور ریجنز (${ltr('customers, regions, buyer_types')}):</strong> مکمل پتہ، فون، کریڈٹ لمٹ/دن، ${ltr('NTN / CNIC / STRN')} اور بائر ٹائپ درج کریں تاکہ ٹیکس و ریکوری صحیح چلے۔</li>
                        <li><strong>وینڈرز / سپلائرز (${ltr('vendors')}):</strong> خام مال اور فٹنگ سپلائرز کے کھاتے۔</li>
                        <li><strong>بینک، اسٹاف، ڈرائیورز، جاب کارڈز اور بزنس سیکٹرز:</strong> بینک اکاؤنٹس (${ltr('bank_accounts')})، ملازمین، گاڑی ڈرائیورز، پروجیکٹ جاب کارڈز اور <strong>بزنس سیکٹرز (${ltr('Business Sectors')})</strong> کی تفصیل۔</li>
                    </ul>
                `, '#0284c7')}
                ${card('پائپ و فٹنگ کیٹلاگ، سائزز اور ریٹ سیٹنگز', `
                    <ul style="margin:0; padding-inline-start:20px;">
                        <li><strong>انوینٹری کے 3 لیول (${ltr('Main → Sub → Item')}):</strong> کیٹیگری ٹائپ (${ltr('Pipes / Fitting / Raw Material')})، سب ٹائپ (${ltr('PVC / HDPE / PPRC')})، فی پیس وزن (${ltr('KG')})، لمبائی، اور کارٹن سائز (${ltr('Pcs/Ctn')}) سیٹ کریں۔</li>
                        <li><strong>ماسٹر لسٹس:</strong> برانڈز، گودام لوکیشنز، سائز، لینتھ، کلاسز، فٹنگ ٹائپس، سائینز اور ${ltr('HS Codes')} الگ فارمز سے مینج کریں۔</li>
                        <li><strong>پرائس، ٹیکس اور ری آرڈر سیٹنگز:</strong> آئٹم یا کسٹمر وائز ریٹ لسٹ، سیلز ٹیکس ریٹ اور کم از کم اسٹاک لیول (${ltr('Reorder Level')}) مقرر کریں۔</li>
                    </ul>
                `, '#047857')}
                ${card('انوینٹری موومنٹ، نیگیٹو اسٹاک اور کلوزنگ پالیسیاں', `
                    <ul style="margin:0; padding-inline-start:20px;">
                        <li><strong>اسٹاک آمد و نکاسی کا ذریعہ:</strong> طے کریں کہ اسٹاک <em>Purchases / IGP</em> سے بڑھے گا اور <em>Sale Invoice / Delivery Challan / OGP</em> سے کم ہوگا۔</li>
                        <li><strong>نیگیٹو اسٹاک سیفٹی پالیسی:</strong>
                            <ul>
                                <li><strong>${ltr('Allow')}:</strong> اسٹاک کم ہونے پر کوئی روک نہیں۔</li>
                                <li><strong>${ltr('Warning Alert')}:</strong> اسٹاک مائنس ہونے پر لائیو بیلنس دکھا کر وارننگ پوچھے گا۔</li>
                                <li><strong>${ltr('Strict Block')}:</strong> گودام میں مال کم ہو تو بل، چالان، گیٹ پاس یا ${ltr('MIN')} سیو ہی نہیں ہونے دے گا۔</li>
                            </ul>
                        </li>
                        <li><strong>کلوزنگ پالیسی:</strong> ${ltr('Continuous Live Stock')}، ${ltr('Monthly Closing & Rollover')} یا ${ltr('Annual Closing')} میں سے منتخب کریں۔</li>
                        <li><strong>واؤچر پوسٹنگ پالیسی (${ltr('Voucher Posting Preferences')}):</strong> بلز اور واؤچرز کی آٹو پوسٹنگ یا ڈرافٹ/مینوئل پوسٹنگ کے اصول سیٹ کریں۔</li>
                    </ul>
                `, '#b45309', '#fffbeb')}
            `
        },
        {
            id: 'tab-sales',
            icon: 'fa-file-invoice-dollar',
            enTitle: '3. Sales & Recovery',
            urTitle: '3. سیلز اور ریکوری',
            enHtml: `
                ${card('Complete Sales Order-to-Cash Workflow', `
                    <ol style="margin:0; padding-inline-start:20px;">
                        <li><strong>Quotation (${ltr('quotations')}):</strong> Prepare price estimates for customers and convert approved quotes directly into Sale Orders or Invoices.</li>
                        <li><strong>Sale Order (${ltr('sale_orders')}):</strong> Book confirmed customer orders and monitor pending/dispatched quantities via the <em>Sale Order Tracker</em>.</li>
                        <li><strong>Delivery Challan (${ltr('delivery_challans')}):</strong> Record physical dispatch with vehicle/driver/builty info and convert directly into a Sale Invoice or Outward Gate Pass.</li>
                        <li><strong>Sale Invoice (${ltr('sale_invoices')}):</strong>
                            <ul>
                                <li>Supports <strong>3-Unit Grid</strong> (${ltr('CTN/PCS, Length, Weight/KG')}) with automatic Per-KG or Per-Pc billing and customizable column visibility via <em>Invoice Grid &amp; Columns</em>.</li>
                                <li>Automatically checks <strong>Negative Stock Safety Policy</strong> and <strong>Closed Period / Month Lock</strong> on save or delete.</li>
                                <li><strong>Convert to FBR:</strong> Click ${ltr('Convert FBR')} on any posted tax invoice to transfer items directly into FBR Digital Invoicing (${ltr('KG &amp; Effective Rate')}).</li>
                            </ul>
                        </li>
                        <li><strong>Sale Return (${ltr('sale_returns')}):</strong> Record returned pipes/fittings to restore stock and credit the customer ledger.</li>
                    </ol>
                `, '#0f766e')}
                ${card('Cash & Bank Receipts & Customer Follow Up', `
                    <ul style="margin:0; padding-inline-start:20px;">
                        <li><strong>Cash Receipts (${ltr('cash_receipts')}) &amp; Bank Receipts (${ltr('bank_receipts')}):</strong> Receive cash, cheque, or online bank transfers against customer accounts; vouchers auto-post to Cash/Bank &amp; Customer Ledgers.</li>
                        <li><strong>Customer Follow Up (${ltr('customer_follow_ups')}) &amp; Payment Reminder Report:</strong> Log recovery calls, payment promises, next follow-up dates, and generate overdue <em>Payment Reminders</em> for customers.</li>
                        <li><strong>WHT Sale Report:</strong> Track withholding tax deductions and customer-wise tax summaries on sales.</li>
                    </ul>
                `, '#1d4ed8')}
            `,
            urHtml: `
                ${card('کوٹیشن سے بل اور ریکوری تک مکمل سیلز طریقہ کار', `
                    <ol style="margin:0; padding-inline-start:20px;">
                        <li><strong>کوٹیشن (${ltr('Quotation')}):</strong> گاہک کو ریٹ بنا کر دیں اور منظوری پر سیدھا سیل آرڈر یا انوائس میں تبدیل کریں۔</li>
                        <li><strong>سیل آرڈر (${ltr('Sale Order')}):</strong> پکے آرڈر بک کریں اور <em>Sale Order Tracker</em> سے بقایا مال کی نگرانی کریں۔</li>
                        <li><strong>ڈیلیوری چالان (${ltr('Delivery Challan')}):</strong> گاڑی، ڈرائیور اور بلٹی تفصیل کے ساتھ مال روانہ کریں اور بعد میں چالان سے سیل انوائس یا گیٹ پاس بنائیں۔</li>
                        <li><strong>سیل انوائس (${ltr('Sale Invoice')}):</strong>
                            <ul>
                                <li><strong>3 یونٹ گرڈ:</strong> ${ltr('PCS / CTN, Length, Weight (KG)')} میں خودکار حساب کتاب اور <em>Invoice Grid &amp; Columns</em> سے کالم ہائیڈ/شو کرنے کی سہولت۔</li>
                                <li>سیو یا ڈیلیٹ کرتے وقت <strong>نیگیٹو اسٹاک پالیسی</strong> اور <strong>بند مہینے کا لاک</strong> خودکار چیک ہوتا ہے۔</li>
                                <li><strong>${ltr('Convert FBR')}:</strong> ٹیکس انوائس کو ایک کلک سے ${ltr('FBR Digital Invoice')} میں (${ltr('KG')} وزن اور ریٹ سمیت) بھیج سکتے ہیں۔</li>
                            </ul>
                        </li>
                        <li><strong>سیل ریٹرن (${ltr('Sale Return')}):</strong> واپس آنے والا مال گودام میں جمع اور گاہک کے کھاتے میں کریڈٹ کریں۔</li>
                    </ol>
                `, '#0f766e')}
                ${card('کیش و بینک وصولیاں اور کسٹمر فالو اپ', `
                    <ul style="margin:0; padding-inline-start:20px;">
                        <li><strong>کیش و بینک ریسیپٹ (${ltr('Cash / Bank Receipts')}):</strong> نقد، چیک یا آن لائن رقم وصول کر کے کھاتے میں جمع کریں۔</li>
                        <li><strong>کسٹمر فالو اپ اور پیمنٹ ریمائنڈر (${ltr('Customer Follow Up & Payment Reminder')}):</strong> ادھار ریکوری کی کالز، وعدے کی تاریخ ریکارڈ کریں اور واجب الادا بلز کی <em>Payment Reminder</em> رپورٹ نکالیں۔</li>
                        <li><strong>ڈبلیو ایچ ٹی سیل رپورٹ (${ltr('WHT Sale Report')}):</strong> سیلز پر کٹنے والے ودہولڈنگ ٹیکس کا مکمل ریکارڈ چیک کریں۔</li>
                    </ul>
                `, '#1d4ed8')}
            `
        },
        {
            id: 'tab-fbr',
            icon: 'fa-qrcode',
            enTitle: '4. FBR Digital Invoicing',
            urTitle: '4. ایف بی آر ڈیجیٹل انوائس',
            enHtml: `
                ${card('FBR / PRAL Setup, 3-Way Calculation & Submission', `
                    <ol style="margin:0; padding-inline-start:20px;">
                        <li><strong>Integration Settings (${ltr('digital_invoice_settings')}):</strong> Configure Seller NTN, STRN, Business Address, Province, POS/Branch ID, and Sandbox vs Production PRAL API Bearer Token.</li>
                        <li><strong>3-Way Unit &amp; Per-KG Rate Engine (${ltr('digital_invoice.html')}):</strong>
                            <ul>
                                <li><strong>${ltr('CTN')}, ${ltr('PIECES')}, ${ltr('QUANTITY (KG)')}:</strong> Enter any one quantity and the grid auto-calculates the others using item ${ltr('Pcs/Ctn')} and ${ltr('Weight/Pc')}.</li>
                                <li><strong>${ltr('UNIT = KG')}:</strong> Pipe &amp; Fitting rows export in ${ltr('KG')} with automatic Per-KG unit price conversion so PRAL quantity &times; rate matches net value accurately.</li>
                            </ul>
                        </li>
                        <li><strong>Customer Verification &amp; Validation:</strong> Auto-validates Customer Type (${ltr('Registered / Unregistered')}), 7/8-digit NTN, 13-digit CNIC, STRN, HS Code, and Tax Rate (${ltr('18% / Further Tax')}) before submission.</li>
                        <li><strong>Submit to FBR (${ltr('submit_to_fbr')}):</strong> Posts invoice to PRAL API, receives official <strong>FBR Invoice Number &amp; QR Code</strong>, and locks posted records against accidental edits.</li>
                    </ol>
                `, '#065f46')}
                ${card('Credit/Debit Notes, Cancellation, Register & Logs', `
                    <ul style="margin:0; padding-inline-start:20px;">
                        <li><strong>Digital Credit Note &amp; Debit Note (${ltr('fbr_digital_credit_notes, fbr_digital_debit_notes')}):</strong> Issue fiscal adjustments referencing original FBR invoice numbers.</li>
                        <li><strong>Invoice Cancellation (${ltr('fbr_invoice_cancellations')}):</strong> Cancel pending/draft digital invoices (Cancelled invoices remain listed in Digital Register without inflating active sales totals).</li>
                        <li><strong>Digital Sale Register, Reports &amp; Logs:</strong> Track Submitted vs Pending invoices, FBR status summary, and full PRAL API JSON request/response logs (${ltr('fbr_integration_logs')}).</li>
                    </ul>
                `, '#047857')}
            `,
            urHtml: `
                ${card('ایف بی آر / PRAL سیٹنگ، 3-وے کیلکولیشن اور سبمیشن', `
                    <ol style="margin:0; padding-inline-start:20px;">
                        <li><strong>انٹیگریشن سیٹنگز (${ltr('Integration Settings')}):</strong> کمپنی کا ${ltr('NTN, STRN, Province')} اور ${ltr('Sandbox / Production API Token')} سیٹ کریں۔</li>
                        <li><strong>3-وے یونٹ اور فی کلو ریٹ (${ltr('CTN / PIECES / QUANTITY (KG)')}):</strong>
                            <ul>
                                <li>آئٹم کے ${ltr('Pcs/Ctn')} اور ${ltr('Weight/Pc')} کی بنیاد پر ${ltr('CTN')}، ${ltr('PCS')} یا ${ltr('KG')} میں سے کوئی بھی ایک لکھنے پر باقی دونوں خانے خودکار اپڈیٹ ہو جاتے ہیں۔</li>
                                <li>پائپ اور فٹنگز کو ${ltr('KG')} یونٹ اور فی کلو ریٹ میں تبدیل کر کے ${ltr('FBR')} کو بھیجا جاتا ہے تاکہ وزن اور رقم 100% برابر رہیں۔</li>
                            </ul>
                        </li>
                        <li><strong>ویلیڈیشن چیک:</strong> سبمٹ کرنے سے پہلے کسٹمر کا ${ltr('Buyer Type, NTN, CNIC, STRN')} اور ${ltr('HS Code')} خودکار چیک ہوتا ہے۔</li>
                        <li><strong>ایف بی آر سبمیشن:</strong> بل پوسٹ ہونے پر آفیشل <strong>${ltr('FBR Invoice No')} اور ${ltr('QR Code')}</strong> موصول ہو کر انوائس پر پرنٹ ہوتا ہے۔</li>
                    </ol>
                `, '#065f46')}
                ${card('کریڈٹ/ڈیبٹ نوٹ، کینسلیشن، رجسٹر اور لاگز', `
                    <ul style="margin:0; padding-inline-start:20px;">
                        <li><strong>کریڈٹ و ڈیبٹ نوٹ (${ltr('Credit / Debit Note')}):</strong> اصل ${ltr('FBR')} انوائس کے حوالے سے ریٹرن یا ریٹ فرق کے نوٹس جاری کریں۔</li>
                        <li><strong>انوائس کینسلیشن و رجسٹر:</strong> کینسل شدہ بل رجسٹر میں ریکارڈ رہتے ہیں لیکن ایکٹو سیلز ٹوٹل میں شامل نہیں ہوتے۔</li>
                        <li><strong>انٹیگریشن لاگز:</strong> ${ltr('PRAL API')} کو بھیجی گئی ہر ریکویسٹ اور جواب کا مکمل ریکارڈ محفوظ رہتا ہے۔</li>
                    </ul>
                `, '#047857')}
            `
        },
        {
            id: 'tab-purchases',
            icon: 'fa-truck-loading',
            enTitle: '5. Purchases & Payments',
            urTitle: '5. خریداری اور ادائیگیاں',
            enHtml: `
                ${card('Procurement Cycle: PO → IGP → Purchase Invoice → Payments', `
                    <ol style="margin:0; padding-inline-start:20px;">
                        <li><strong>Purchase Order (${ltr('purchase_orders')}):</strong> Issue raw material (PVC Resin, Stabilizer, Calcium, Titanium, Oil) or finished fitting orders to vendors and monitor balance due on <em>Purchase Order Tracker</em>.</li>
                        <li><strong>Purchase Invoice (${ltr('purchase_invoices')}):</strong> Record supplier bills with bags/weight, GST tax, freight/builty charges, and warehouse location. Weighted Average Purchase Cost updates automatically for Raw Material valuation.</li>
                        <li><strong>Purchase Return (${ltr('purchase_returns')}):</strong> Return defective or excess raw material/goods to deduct stock and debit the vendor ledger.</li>
                        <li><strong>Cash Payments (${ltr('cash_payments')}) &amp; Bank Payments (${ltr('bank_payments')}):</strong> Record vendor payments, factory expenses, salaries, and utility bills against COA or Vendor accounts.</li>
                    </ol>
                `, '#7c2d12')}
            `,
            urHtml: `
                ${card('خریداری اور سپلائر ادائیگیوں کا مکمل طریقہ کار', `
                    <ol style="margin:0; padding-inline-start:20px;">
                        <li><strong>پرچیز آرڈر (${ltr('Purchase Order')}):</strong> خام مال (ریزن، سٹیبلائزر، کیلشیم وغیرہ) یا فٹنگز کا آرڈر جاری کریں اور <em>PO Tracker</em> سے پینڈنگ مال دیکھیں۔</li>
                        <li><strong>پرچیز انوائس (${ltr('Purchase Invoice')}):</strong> سپلائر بل کے مطابق وزن، بیگز، ٹیکس اور کرایہ درج کر کے اسٹاک اور وینڈر کھاتہ اپڈیٹ کریں۔ خام مال کی ایوریج کاسٹ خودکار بنتی ہے۔</li>
                        <li><strong>پرچیز ریٹرن (${ltr('Purchase Return')}):</strong> خراب یا فالتو مال سپلائر کو واپس کر کے کھاتے سے کم کریں۔</li>
                        <li><strong>کیش و بینک پیمنٹس (${ltr('Cash / Bank Payments')}):</strong> سپلائرز کو ادائیگی، تنخواہیں اور فیکٹری اخراجات پوسٹ کریں۔</li>
                    </ol>
                `, '#7c2d12')}
            `
        },
        {
            id: 'tab-store',
            icon: 'fa-industry',
            enTitle: '6. Store, Production & Closing',
            urTitle: '6. اسٹور، پروڈکشن و کلوزنگ',
            enHtml: `
                ${card('Manufacturing Flow: Formulas → MIN → Floor WIP → Production Notes', `
                    <ol style="margin:0; padding-inline-start:20px;">
                        <li><strong>Formulas / Recipes (${ltr('formulas, formula_items, formula_categories')}):</strong> Define exact raw-material batch mixes (PVC Resin, Stabilizer, Calcium, Titanium, Lubricant/Oil) per pipe or fitting brand.</li>
                        <li><strong>Material Issue Notes (${ltr('material_issue_notes')}):</strong> Issue raw material bags/KG from Store to the Factory Floor (${ltr('WIP')}). Negative Stock Policy enforces stock safety on save/post.</li>
                        <li><strong>Production Notes (${ltr('production_notes')}):</strong> Record finished Pipe &amp; Fitting output (${ltr('PCS / CTN / KGS')}) along with regrind/scrap recovery to move goods from Floor WIP into Finished Goods Stock.</li>
                        <li><strong>Inward &amp; Outward Gate Passes (${ltr('IGP / OGP')}):</strong> Track gate-level inward arrivals and outward vehicle dispatches, plus <strong>Inventory Transfers (${ltr('inventory_transfers')})</strong> between godown locations.</li>
                    </ol>
                `, '#065f46')}
                ${card('Adjustments & Monthly Inventory Closing & Stock Audit', `
                    <ul style="margin:0; padding-inline-start:20px;">
                        <li><strong>Add / Reduce / Auto Adjustments:</strong> Correct damaged, wastage, or surplus stock anytime via <em>Add Inventory Adjustments</em>, <em>Reduce Inventory Adjustments</em>, or row-wise <em>Auto Adjustments</em> (enter physical count before pressing Adjust All!).</li>
                        <li><strong>Monthly Inventory Closing (${ltr('inventory_monthly_closings')}):</strong>
                            <ul>
                                <li>Opens with <strong>Physical = System</strong> (${ltr('0.00 KGS')} variance) across <strong>3 Multi-Unit Columns</strong> (${ltr('CTN/BAG, PCS, KGS')}) with forward &amp; reverse auto-calculation.</li>
                                <li>Use <strong>Refresh</strong> to fetch live balances, <strong>Print Godown Sheet</strong> for physical verification, and <strong>Reconcile &amp; Close Month</strong> (requires <em>Monthly</em> or <em>Annual Closing</em> policy, Admin PIN, and typing ${ltr('CLOSE')}).</li>
                                <li>Optional <strong>Auto-Adjust checkbox</strong> creates Add/Reduce vouchers automatically on month-end, locks back-dated entries in that period, and feeds Balance Sheet closing stock (${ltr('Admin Re-open Month')} unlocks if needed).</li>
                            </ul>
                        </li>
                    </ul>
                `, '#b45309', '#fffbeb')}
            `,
            urHtml: `
                ${card('فیکٹری پروڈکشن: فارمولے ← میٹیریل ایشو ← فلور WIP ← پروڈکشن نوٹ', `
                    <ol style="margin:0; padding-inline-start:20px;">
                        <li><strong>فارمولے (${ltr('Formulas')}):</strong> ہر برانڈ کے پائپ یا فٹنگ کے لیے خام مال کا تناسب (ریزن، سٹیبلائزر، کیلشیم، آئل وغیرہ) سیٹ کریں۔</li>
                        <li><strong>میٹیریل ایشو نوٹ (${ltr('MIN')}):</strong> گودام سے فیکٹری فلور (${ltr('WIP')}) پر خام مال جاری کریں — سیو/پوسٹ پر نیگیٹو اسٹاک پالیسی چیک ہوتی ہے۔</li>
                        <li><strong>پروڈکشن نوٹ (${ltr('Production Notes')}):</strong> تیار شدہ پائپس اور فٹنگز (${ltr('PCS / CTN / KGS')}) اور اسکریپ کا اندراج کریں تاکہ مال تیار اسٹاک میں جمع ہو۔</li>
                        <li><strong>گیٹ پاس (${ltr('IGP / OGP')}) اور اسٹاک ٹرانسفر:</strong> فیکٹری گیٹ پر آنے/جانے والے مال اور ایک گودام سے دوسرے گودام (${ltr('Inventory Transfers')}) میں منتقلی کا ریکارڈ رکھیں۔</li>
                    </ol>
                `, '#065f46')}
                ${card('اسٹاک ایڈجسٹمنٹس اور منتھلی انوینٹری کلوزنگ و آڈٹ', `
                    <ul style="margin:0; padding-inline-start:20px;">
                        <li><strong>ایڈ / ریڈیوس / آٹو ایڈجسٹمنٹس:</strong> ٹوٹ پھوٹ، ویسٹیج یا اضافی اسٹاک درست کرنے کے لیے (<em>Auto Adjustments</em> میں صرف وہی رو ایڈجسٹ کریں جس کا فزیکل درج کیا ہو)۔</li>
                        <li><strong>منتھلی انوینٹری کلوزنگ (${ltr('Monthly Inventory Closing')}):</strong>
                            <ul>
                                <li>کھلتے ہی <strong>Physical = System</strong> (${ltr('0.00 KGS')}) آتا ہے اور <strong>3 کالم (${ltr('CTN/BAG, PCS, KGS')})</strong> میں فارورڈ و ریورس آٹو کیلکولیشن کام کرتی ہے۔</li>
                                <li>تازہ بیلنس کے لیے <strong>Refresh</strong>، گودام گنتی کے لیے <strong>Print Godown Sheet</strong>، اور مہینہ بند کرنے کے لیے <strong>Reconcile &amp; Close Month</strong> دبائیں (${ltr('Monthly Closing Policy')}، ایڈمن پن اور ${ltr('CLOSE')} ضروری ہے)۔</li>
                                <li>پاپ اپ میں موجود <strong>Auto-Adjust</strong> چیک باکس خودکار ایڈ/ریڈیوس واؤچرز بناتا ہے اور مہینہ لاک کر دیتا ہے (ضرورت پر ایڈمن <strong>Re-open Month</strong> سے ان لاک کر سکتا ہے)۔</li>
                            </ul>
                        </li>
                    </ul>
                `, '#b45309', '#fffbeb')}
            `
        },
        {
            id: 'tab-pos',
            icon: 'fa-cash-register',
            enTitle: '7. POS Counter',
            urTitle: '7. پی او ایس کاؤنٹر',
            enHtml: `
                ${card('Retail POS Counter & Branch Operations', `
                    <ul style="margin:0; padding-inline-start:20px;">
                        <li><strong>POS Dashboard &amp; Counter Sale (${ltr('pos_sale')}):</strong> Fast barcode/search counter billing for assigned items (${ltr('pos_assigned_items')}) with thermal receipt printing, multi-payment cash/card split, and quick discounts.</li>
                        <li><strong>Hold &amp; Resume Bills (${ltr('pos_hold_sales')}):</strong> Park an unfinished customer cart on Hold and resume it later without losing active queue speed.</li>
                        <li><strong>POS Sale Return &amp; Register:</strong> Process counter returns (${ltr('pos_sale_return')}) and audit daily receipts via <em>POS Sale Register</em>.</li>
                        <li><strong>POS Day Closing &amp; Cash Movements (${ltr('pos_day_closings, pos_cash_movements')}):</strong> Record opening float, cash-in/out payouts, and reconcile physical drawer cash against system sales at shift close.</li>
                        <li><strong>POS Settings &amp; FBR Branch Mapping (${ltr('pos_settings, pos_fbr_branch_mappings')}):</strong> Configure branch terminals, default printer format, and fiscal POS IDs.</li>
                    </ul>
                `, '#6d28d9')}
            `,
            urHtml: `
                ${card('ریٹیل پی او ایس کاؤنٹر اور برانچ سسٹم', `
                    <ul style="margin:0; padding-inline-start:20px;">
                        <li><strong>POS ڈیش بورڈ اور کاؤنٹر سیل:</strong> تیز رفتار بلنگ، بارکوڈ/نام سرچ، فوری ڈسکاؤنٹ اور تھرمل رسید پرنٹنگ۔</li>
                        <li><strong>ہولڈ بلز (${ltr('Hold & Resume')}):</strong> ادھورے بل کو عارضی ہولڈ کر کے اگلے گاہک کا بل بنائیں اور بعد میں ہولڈ بل دوبارہ کھولیں۔</li>
                        <li><strong>POS ریٹرن اور سیل رجسٹر:</strong> کاؤنٹر پر واپسی اور پورے دن کے بلوں کا مکمل ریکارڈ۔</li>
                        <li><strong>ڈے کلوزنگ اور کیش موومنٹ (${ltr('POS Day Closing')}):</strong> شفٹ کے آخر میں دراز کے نقد پیسوں کا نظام کی سیل اور کیش خرچ سے ملان اور کلوزنگ۔</li>
                        <li><strong>POS سیٹنگز و FBR برانچ میپنگ:</strong> کاؤنٹر پرنٹر، برانچ ٹرمینل اور ایف بی آر POS آئی ڈی کی ترتیب۔</li>
                    </ul>
                `, '#6d28d9')}
            `
        },
        {
            id: 'tab-journal',
            icon: 'fa-book-open',
            enTitle: '8. Journal & Notes',
            urTitle: '8. جرنل واؤچر و نوٹس',
            enHtml: `
                ${card('General Journal Vouchers (JV), Notes & Notifications', `
                    <ul style="margin:0; padding-inline-start:20px;">
                        <li><strong>General Journal Voucher (${ltr('general_journal_vouchers')}):</strong> Post direct Debit/Credit double-entry adjustments, accruals, depreciation, tax transfers, and inter-party settlements where Total Debit must equal Total Credit.</li>
                        <li><strong>Journal Notes (${ltr('journal_notes')}):</strong> Keep internal audit memos, reminder remarks, and operational shift notes tagged by date.</li>
                        <li><strong>Admin Notifications:</strong> View important system alerts, stock warnings, and administrative notices directly from the Notes menu.</li>
                    </ul>
                `, '#0f766e')}
            `,
            urHtml: `
                ${card('جنرل جرنل واؤچر (JV)، جرنل نوٹس اور ایڈمن نوٹیفکیشنز', `
                    <ul style="margin:0; padding-inline-start:20px;">
                        <li><strong>جنرل جرنل واؤچر (${ltr('JV')}):</strong> براہِ راست ڈیبٹ/کریڈٹ ایڈجسٹمنٹس، اخراجات کے اکروئلز اور کھاتوں کے درمیان منتقلی (ڈیبٹ اور کریڈٹ کا برابر ہونا ضروری ہے)۔</li>
                        <li><strong>جرنل نوٹس (${ltr('Journal Notes')}):</strong> آڈٹ نوٹس، یاددہانی اور اہم دفتری پیغامات محفوظ رکھیں۔</li>
                        <li><strong>ایڈمن نوٹیفکیشنز:</strong> سسٹم الرٹس اور انتظامی پیغامات ایک جگہ دیکھیں۔</li>
                    </ul>
                `, '#0f766e')}
            `
        },
        {
            id: 'tab-finance-reports',
            icon: 'fa-balance-scale',
            enTitle: '9. Financial Reports',
            urTitle: '9. مالیاتی رپورٹس',
            enHtml: `
                ${card('Core Financial Statements & Audit Tools', `
                    <ul style="margin:0; padding-inline-start:20px;">
                        <li><strong>Balance Sheet (Statement of Financial Position):</strong> Live Assets, Liabilities &amp; Equity with <em>Smart Reclass</em>, <em>Comparative Prior Period</em>, <em>Year-End Closing</em>, <em>Audit Diagnostic</em>, and the <strong>Auto / Manual Stock Valuation Sheet</strong> (${ltr('bs_manual_stock_rates')} — override Raw Material, WIP, or Brand category rates per month or reset All Auto).</li>
                        <li><strong>Income Statement (Profit &amp; Loss):</strong> Period Revenue, Cost of Goods Sold (synced with closing stock valuation), Gross Profit, Operating Expenses, and Net Profit.</li>
                        <li><strong>Trial Balance &amp; Cash/Bank Balances:</strong> Verify balanced Debit/Credit totals across all Main, Sub, and Detail COA heads and live cash/bank liquidity.</li>
                    </ul>
                `, '#1e3a8a')}
                ${card('Account Ledgers, Journal & Receivables/Payables Aging', `
                    <ul style="margin:0; padding-inline-start:20px;">
                        <li><strong>Account Ledgers (View &amp; Print Multi-Ledger):</strong> Drill-down transaction history for any Customer, Vendor, Bank, or Expense account with Opening/Closing balances, Excel export, and PDF print.</li>
                        <li><strong>Customer &amp; Vendor Balances + AR/AP Aging:</strong> Track overdue buckets (${ltr('0-30, 31-60, 61-90, 90+ Days')}), <em>Payment Reminder Report</em>, and <em>Print Voucher</em> / <em>Journal Report</em> / <em>Job Ledgers</em>.</li>
                    </ul>
                `, '#0369a1')}
            `,
            urHtml: `
                ${card('بنیادی مالیاتی رپورٹس اور آڈٹ ٹولز', `
                    <ul style="margin:0; padding-inline-start:20px;">
                        <li><strong>بیلنس شیٹ (${ltr('Balance Sheet')}):</strong> اثاثہ جات، واجبات اور سرمایہ کا مکمل موازنہ معہ <em>Smart Reclass</em>، <em>Year-End Closing</em>، <em>Audit Diagnostic</em> اور <strong>اسٹاک ویلیو ایشن شیٹ</strong> (جہاں آپ خام مال، ${ltr('WIP')} یا برانڈ وائز ریٹ ${ltr('Auto / Manual')} سیٹ کر سکتے ہیں)۔</li>
                        <li><strong>نفع و نقصان (${ltr('Income Statement / P&L')}):</strong> کل سیل، لاگت (${ltr('COGS')})، مجموعی منافع اور خالص منافع کی رپورٹ۔</li>
                        <li><strong>ٹرائل بیلنس اور کیش/بینک بیلنس:</strong> ڈیبٹ اور کریڈٹ کا 100% ہم آہنگ خلاصہ اور تمام بینک/کیش کھاتوں کا بیلنس۔</li>
                    </ul>
                `, '#1e3a8a')}
                ${card('کھاتہ لیجرز، جرنل اور ادھار ایجنگ رپورٹس', `
                    <ul style="margin:0; padding-inline-start:20px;">
                        <li><strong>اکاؤنٹ لیجر (ویو و ملٹی پرنٹ):</strong> کسی بھی کسٹمر، سپلائر، بینک یا خرچے کا تاریخ وار کھاتہ، ڈرل ڈاؤن اور پی ڈی ایف/ایکسل۔</li>
                        <li><strong>کسٹمر/وینڈر بیلنس و ایجنگ (${ltr('AR / AP Aging')}):</strong> پرانے ادھار کی مدت (${ltr('30/60/90+ Days')})، <em>Payment Reminder</em>، <em>Journal Report</em> اور <em>Job Ledgers</em>۔</li>
                    </ul>
                `, '#0369a1')}
            `
        },
        {
            id: 'tab-mfg-reports',
            icon: 'fa-chart-bar',
            enTitle: '10. Costing & Trade Reports',
            urTitle: '10. کاسٹنگ و تجارتی رپورٹس',
            enHtml: `
                ${card('Production Costing, WIP & Stock Analytics', `
                    <ul style="margin:0; padding-inline-start:20px;">
                        <li><strong>Production Costing &amp; WIP Statement (${ltr('mfg_monthly_wip')}):</strong> Computes Brand-wise Cost per KG &amp; Cost per Piece (${ltr('Raw Material + Overheads: Electricity, Labor/Wages, Maintenance')}), Daily WIP Flow, Floor Utilization %, and <em>Lock Month-End WIP</em>.</li>
                        <li><strong>Raw Material Flow / Inventory at Average Cost:</strong> Period carry-forward report showing Opening, Purchases/Production, Issue/Sales, and Closing Stock under Weighted Avg / Last / FIFO costing.</li>
                        <li><strong>Inventory Balances &amp; Ledgers (View &amp; Print):</strong> Live 3-unit grouped columns — Pipes (${ltr('PCS | KG')}), Fittings (${ltr('CTN | PCS | KG')}), and Raw Material (${ltr('BAGS | KG')}) — across <em>View/Print Inventory Ledgers</em>, <em>Material Consumption</em> (with Bags), <em>Production Report</em>, <em>Below Re-order Level</em>, and <em>Product Serials Tracking</em>.</li>
                        <li><strong>Job Ledgers &amp; Price List Management:</strong> View project-wise <em>Job Ledgers</em> (with period filter, Debit/Credit &amp; running Profit/Loss) and manage <em>Price List &amp; Revision</em> history.</li>
                    </ul>
                `, '#047857')}
                ${card('Sales, Purchase, Margin & Tax Reports', `
                    <ul style="margin:0; padding-inline-start:20px;">
                        <li><strong>Sales Reports Suite:</strong> <em>Sale Report</em>, <em>Sale Register</em>, <em>Party Sale Summary</em>, <em>Sale Activity (Invoice &amp; Customer-Wise)</em>, <em>Item Sale Summary &amp; Analysis</em>, <em>Item-Wise Profit &amp; Loss</em>, <em>Recovery Receipts Report</em>, <em>WHT Sale Report</em>, <em>Services Analysis</em>, and <em>Sale Order Tracker</em>.</li>
                        <li><strong>Purchase Reports Suite:</strong> <em>Purchase Register</em>, <em>Purchase Summary</em>, <em>Party Purchase Summary</em>, <em>Purchase Activity (Invoice &amp; Party-Wise)</em>, <em>Item Purchase Summary &amp; Analysis</em>, <em>Payments Report</em>, <em>Purchase Order Tracker</em>, and <em>Price List Management</em>.</li>
                    </ul>
                `, '#0284c7')}
            `,
            urHtml: `
                ${card('پروڈکشن کاسٹنگ، WIP اور گودام اسٹاک رپورٹس', `
                    <ul style="margin:0; padding-inline-start:20px;">
                        <li><strong>پروڈکشن کاسٹنگ و WIP سٹیٹمنٹ:</strong> برانڈ کے حساب سے فی کلو اور فی پیس لاگت (خام مال + بجلی، لیبر و فیکٹری اوورہیڈز)، روزانہ کا ${ltr('WIP')} فلو اور <em>Lock Month-End WIP</em>۔</li>
                        <li><strong>انوینٹری و را میٹیریل فلو (${ltr('Average Cost')}):</strong> پچھلے مہینے کا اوپننگ، خرید/پروڈکشن، ایشو/سیل اور کلوزنگ اسٹاک ویلیو۔</li>
                        <li><strong>انوینٹری بیلنس و لیجر (3 یونٹ کالمز):</strong> پائپ (${ltr('PCS | KG')})، فٹنگ (${ltr('CTN | PCS | KG')})، اور خام مال (${ltr('BAGS | KG')}) کے علیحدہ کالمز — <em>Inventory Ledgers</em>، <em>Material Consumption</em> (بیگز سمیت)، <em>Production Report</em>، <em>Below Re-order Level</em> اور <em>Product Serials Tracking</em> میں۔</li>
                        <li><strong>جاب لیجرز اور پرائس لسٹ (${ltr('Job Ledgers & Price List')}):</strong> ہر جاب کا منافع/نقصان مع تاریخ فلٹر اور آئٹم پرائس لسٹ کی مکمل ہسٹری دیکھیں۔</li>
                    </ul>
                `, '#047857')}
                ${card('سیلز، پرچیز، منافع اور ٹیکس رپورٹس', `
                    <ul style="margin:0; padding-inline-start:20px;">
                        <li><strong>سیلز رپورٹس:</strong> سیل رجسٹر، پارٹی و آئٹم سمری، انوائس و کسٹمر وائز ایکٹیویٹی، <em>Item-Wise Profit &amp; Loss</em>، ریکوری رپورٹ، <em>WHT Sale Report</em>، سروسز اینالسز اور سیل آرڈر ٹریکر۔</li>
                        <li><strong>پرچیز رپورٹس:</strong> پرچیز رجسٹر، پارٹی و آئٹم خریداری اینالسز، پیمنٹ رپورٹ، پرچیز آرڈر ٹریکر اور پرائس لسٹ مینجمنٹ۔</li>
                    </ul>
                `, '#0284c7')}
            `
        },
        {
            id: 'tab-admin',
            icon: 'fa-shield-alt',
            enTitle: '11. SMS, Admin & Security',
            urTitle: '11. ایس ایم ایس، ایڈمن و سیکیورٹی',
            enHtml: `
                ${card('SMS & WhatsApp Customer Communication', `
                    <ul style="margin:0; padding-inline-start:20px;">
                        <li><strong>SMS Templates &amp; API Settings (${ltr('sms_templates, communication_api_settings')}):</strong> Configure reusable Urdu/English billing and payment reminder templates.</li>
                        <li><strong>Send Ledger Summary &amp; Bulk Messages (${ltr('sms_logs, communication_logs')}):</strong> Send instant receivable balance updates or festive/rate circulars to customers directly from the SMS menu.</li>
                    </ul>
                `, '#0369a1')}
                ${card('Security, Approvals, Period Locks & Backups', `
                    <ul style="margin:0; padding-inline-start:20px;">
                        <li><strong>User Logins, Rights, Session Logs &amp; Activity Logs (${ltr('users, user_rights, user_login_sessions, user_activity_logs')}):</strong> Assign module-by-module view/create/edit/delete permissions, monitor active/past <em>User Session Logs</em>, and audit every transaction edit.</li>
                        <li><strong>Currency &amp; Financial Year Setup (${ltr('currency, financial_year')}):</strong> Configure base/multi-currency formatting and active accounting periods.</li>
                        <li><strong>Approval Desk (${ltr('transaction_approvals')}):</strong> Supervise and approve/reject pending restricted entries before final ledger posting.</li>
                        <li><strong>Financial Year &amp; Closed Month Lock:</strong> Locks transactions on or before locked financial dates or closed monthly inventory periods (${ltr('db_config.php enforcePeriodLockOrExit')}).</li>
                        <li><strong>4-Digit Master Security PIN (${ltr('app_security_pin_config')}):</strong> Protects Login, Balance Sheet, Excel Import/Export, Marketing Brochure, Month Closing/Reopen, and Clear Transactions.</li>
                        <li><strong>SQL Backup &amp; Import Snapshots (${ltr('data_import_snapshots')}):</strong> Always download a daily SQL Backup before bulk Excel imports or maintenance operations.</li>
                    </ul>
                `, '#991b1b', '#fef2f2')}
            `,
            urHtml: `
                ${card('ایس ایم ایس اور واٹس ایپ کسٹمر پیغامات', `
                    <ul style="margin:0; padding-inline-start:20px;">
                        <li><strong>ایس ایم ایس ٹیمپلیٹس (${ltr('SMS Templates')}):</strong> بل، ادائیگی اور وصولی کے تیار پیغامات سیٹ کریں۔</li>
                        <li><strong>لیجر سمری اور بلک میسج:</strong> صارفین کو ایک کلک میں ان کا بقایا کھاتہ یا نئے ریٹس کی اطلاع بھیجیں (${ltr('communication_logs')} میں ریکارڈ محفوظ رہتا ہے)۔</li>
                    </ul>
                `, '#0369a1')}
                ${card('سیکیورٹی، اپروول ڈیسک، پیریڈ لاک اور بیک اپ', `
                    <ul style="margin:0; padding-inline-start:20px;">
                        <li><strong>یوزر رائٹس، سیشن لاگز اور ایکٹیویٹی لاگ:</strong> ہر آپریٹر کے اختیارات محدود کریں، فعال و پرانے <em>User Session Logs</em> دیکھیں اور تمام ترمیمات کا ریکارڈ چیک کریں۔</li>
                        <li><strong>کرنسی اور فنانشل ایئر سیٹنگ (${ltr('Currency & Financial Year')}):</strong> کرنسی کی ترتیب اور مالی سال کی مدت مقرر کریں۔</li>
                        <li><strong>اپروول ڈیسک (${ltr('Approval Desk')}):</strong> حساس واؤچرز یا ترمیمات کو حتمی پوسٹنگ سے پہلے منظور یا مسترد کریں۔</li>
                        <li><strong>فنانشل ایئر اور بند مہینے کا لاک:</strong> لاک شدہ تاریخ یا کلوز شدہ مہینے میں بیک ڈیٹ انٹری، ایڈٹ یا ڈیلیٹ خودکار بلاک رہتا ہے۔</li>
                        <li><strong>4-ہندسوں کا ماسٹر سیکیورٹی پن (${ltr('Master Security PIN')}):</strong> بیلنس شیٹ، ایکسل امپورٹ/ایکسپورٹ، منتھ کلوزنگ، اور ٹرانزیکشن کلیئر جیسے حساس حصوں کی حفاظت کرتا ہے۔</li>
                        <li><strong>روزانہ SQL بیک اپ:</strong> کام ختم کرنے کے بعد ایڈمن مینو سے <code>Backup Utility</code> کے ذریعے SQL بیک اپ ضرور محفوظ کریں۔</li>
                    </ul>
                `, '#991b1b', '#fef2f2')}
            `
        }
    ];

    window.ERPUserGuideModule = {
        lang: 'ur',
        activeTab: 'tab-intro',
        searchQuery: '',

        init: function() {
            const saved = localStorage.getItem(LANG_STORAGE_KEY);
            this.lang = (saved === 'en' || saved === 'ur') ? saved : 'ur';
            this.activeTab = 'tab-intro';
            this.searchQuery = '';
            const searchEl = document.getElementById('ugSearchInput');
            if (searchEl) searchEl.value = '';
            this.render();
            this.fitModalWindow();
        },

        fitModalWindow: function() {
            const wrapper = document.getElementById('erpUserGuideWrapper');
            if (!wrapper) return;
            const modalBody = wrapper.closest('.modal-body');
            if (modalBody) {
                modalBody.style.padding = '0';
                modalBody.style.margin = '0';
                modalBody.style.flex = '1 1 auto';
                modalBody.style.minHeight = '0';
                modalBody.style.overflow = 'hidden';
                modalBody.style.display = 'flex';
                modalBody.style.flexDirection = 'column';
            }

            const container = wrapper.closest('.modal-container');
            if (!container || window.innerWidth <= 768 || container.classList.contains('modal-maximized')) return;

            const hasOverride = window.FormSizeManager && window.FormSizeManager.hasCustomOverride('ERP User Guide');
            if (!hasOverride) {
                const modalHeader = container.querySelector('.modal-header');
                if (modalHeader) {
                    modalHeader.style.margin = '0';
                    modalHeader.style.flexShrink = '0';
                }
                const vw = window.innerWidth;
                const vh = window.innerHeight;
                const targetW = Math.min(1000, vw - 36);
                const targetH = Math.min(Math.floor(vh * 0.86), vh - 36);
                const top = Math.max(12, Math.floor((vh - targetH) / 2));
                const left = Math.max(12, Math.floor((vw - targetW) / 2));

                container.style.padding = '0';
                container.style.width = targetW + 'px';
                container.style.height = targetH + 'px';
                container.style.maxHeight = (vh - 20) + 'px';
                container.style.top = top + 'px';
                container.style.left = left + 'px';
                container.style.transform = 'none';
            }
        },

        setLanguage: function(newLang) {
            if (newLang !== 'en' && newLang !== 'ur') return;
            this.lang = newLang;
            localStorage.setItem(LANG_STORAGE_KEY, newLang);
            this.render();
        },

        switchTab: function(tabId) {
            this.activeTab = tabId;
            if (this.searchQuery) {
                this.searchQuery = '';
                const searchEl = document.getElementById('ugSearchInput');
                if (searchEl) searchEl.value = '';
            }
            this.render();
        },

        filterSearch: function(val) {
            this.searchQuery = String(val || '').trim();
            this.renderContentOnly();
        },

        clearSearch: function() {
            this.searchQuery = '';
            const searchEl = document.getElementById('ugSearchInput');
            if (searchEl) searchEl.value = '';
            this.renderContentOnly();
        },

        render: function() {
            const wrapper = document.getElementById('erpUserGuideWrapper');
            if (!wrapper) return;
            const ui = UI_STRINGS[this.lang];
            wrapper.setAttribute('dir', ui.dir);

            const titleEl = document.getElementById('ugMainTitle');
            const subEl = document.getElementById('ugMainSubtitle');
            const printEl = document.getElementById('ugPrintLabel');
            const searchEl = document.getElementById('ugSearchInput');
            const clearEl = document.getElementById('ugBtnClearSearch');
            const expAllEl = document.getElementById('ugBtnExpandAll');
            const colAllEl = document.getElementById('ugBtnCollapseAll');
            const footerEl = document.getElementById('ugFooterText');

            if (titleEl) titleEl.textContent = ui.title;
            if (subEl) subEl.textContent = ui.subtitle;
            if (printEl) printEl.textContent = ui.printBtn;
            if (searchEl) searchEl.placeholder = ui.searchPlaceholder;
            if (clearEl) clearEl.textContent = ui.clearBtn;
            if (expAllEl) expAllEl.textContent = ui.expandAllBtn;
            if (colAllEl) colAllEl.textContent = ui.collapseAllBtn;
            if (footerEl) footerEl.textContent = ui.footerNote;

            // Toggle button active highlight
            const btnEn = document.getElementById('ugBtnLangEn');
            const btnUr = document.getElementById('ugBtnLangUr');
            if (btnEn && btnUr) {
                const isEn = (this.lang === 'en');
                btnEn.style.background = isEn ? '#ffffff' : 'transparent';
                btnEn.style.color = isEn ? '#0f172a' : '#e2e8f0';
                btnEn.style.fontWeight = isEn ? '800' : '600';
                btnUr.style.background = !isEn ? '#ffffff' : 'transparent';
                btnUr.style.color = !isEn ? '#0f172a' : '#e2e8f0';
                btnUr.style.fontWeight = !isEn ? '800' : '600';
            }

            // Navigation Pills (wrapped cleanly so nothing clips on sides)
            const pillsEl = document.getElementById('guideNavPills');
            if (pillsEl) {
                let pillsHtml = '';
                SECTIONS.forEach(sec => {
                    const isActive = (sec.id === this.activeTab) && !this.searchQuery;
                    const label = (this.lang === 'en') ? sec.enTitle : sec.urTitle;
                    pillsHtml += `
                        <button type="button" onclick="window.ERPUserGuideModule.switchTab('${sec.id}')"
                            style="padding:7px 13px; border-radius:20px; border:1px solid ${isActive ? 'var(--theme-primary, #1F4E79)' : '#cbd5e1'}; background:${isActive ? 'var(--theme-primary, #1F4E79)' : '#ffffff'}; color:${isActive ? '#ffffff' : '#334155'}; font-size:12.5px; font-weight:700; cursor:pointer; white-space:nowrap; display:inline-flex; align-items:center; gap:6px; transition:0.15s;">
                            <i class="fas ${sec.icon}"></i> <span>${label}</span>
                        </button>
                    `;
                });
                const allActive = (this.activeTab === 'all') && !this.searchQuery;
                pillsHtml += `
                    <button type="button" onclick="window.ERPUserGuideModule.switchTab('all')"
                        style="padding:7px 13px; border-radius:20px; border:1px solid ${allActive ? '#065f46' : '#86efac'}; background:${allActive ? '#065f46' : '#f0fdf4'}; color:${allActive ? '#ffffff' : '#166534'}; font-size:12.5px; font-weight:700; cursor:pointer; white-space:nowrap; display:inline-flex; align-items:center; gap:6px;">
                        <i class="fas fa-layer-group"></i> <span>${ui.showAllBtn}</span>
                    </button>
                `;
                pillsEl.innerHTML = pillsHtml;
            }

            this.renderContentOnly();
        },

        renderContentOnly: function() {
            const contentEl = document.getElementById('guideContentArea');
            if (!contentEl) return;
            const ui = UI_STRINGS[this.lang];
            const q = this.searchQuery.toLowerCase();

            let matched = SECTIONS;
            if (q) {
                matched = SECTIONS.filter(sec => {
                    const hay = `${sec.enTitle} ${sec.urTitle} ${sec.enHtml} ${sec.urHtml}`.replace(/<[^>]+>/g, ' ').toLowerCase();
                    return hay.includes(q);
                });
            } else if (this.activeTab !== 'all') {
                matched = SECTIONS.filter(sec => sec.id === this.activeTab);
            }

            if (matched.length === 0) {
                contentEl.innerHTML = `<div style="text-align:center; padding:35px; background:#ffffff; border:1px solid #cbd5e1; border-radius:10px; color:#64748b; font-weight:600;">${ui.noMatch}</div>`;
                return;
            }

            let html = '';
            matched.forEach(sec => {
                const title = (this.lang === 'en') ? sec.enTitle : sec.urTitle;
                const body = (this.lang === 'en') ? sec.enHtml : sec.urHtml;
                html += `
                    <div class="ug-section-block" style="margin-bottom:20px;">
                        <h3 style="margin:0 0 12px 0; color:#0f172a; font-size:17px; font-weight:800; display:flex; align-items:center; gap:8px; border-bottom:2px solid #cbd5e1; padding-bottom:6px;">
                            <i class="fas ${sec.icon}" style="color:var(--theme-primary, #1F4E79);"></i>
                            <span>${title}</span>
                        </h3>
                        ${body}
                    </div>
                `;
            });
            contentEl.innerHTML = html;

            if (q) {
                contentEl.querySelectorAll('.ug-card').forEach(c => {
                    const text = (c.textContent || '').toLowerCase();
                    if (text.includes(q)) {
                        this.setCardState(c, true);
                    } else {
                        c.style.display = 'none';
                    }
                });
            } else {
                const firstCard = contentEl.querySelector('.ug-card');
                if (firstCard) this.setCardState(firstCard, true);
            }
        },

        setCardState: function(cardEl, open) {
            if (!cardEl) return;
            const body = cardEl.querySelector('.ug-card-body');
            const chev = cardEl.querySelector('.ug-chevron');
            if (body) body.style.display = open ? 'block' : 'none';
            if (chev) chev.style.transform = open ? 'rotate(0deg)' : 'rotate(-90deg)';
        },

        toggleCard: function(hdrEl) {
            const cardEl = hdrEl ? hdrEl.closest('.ug-card') : null;
            if (!cardEl) return;
            const body = cardEl.querySelector('.ug-card-body');
            const isOpen = body && body.style.display !== 'none';
            this.setCardState(cardEl, !isOpen);
        },

        setAllCards: function(open) {
            const contentEl = document.getElementById('guideContentArea');
            if (!contentEl) return;
            contentEl.querySelectorAll('.ug-card').forEach(c => {
                if (c.style.display !== 'none') {
                    this.setCardState(c, !!open);
                }
            });
        },

        printGuide: function() {
            const ui = UI_STRINGS[this.lang];
            let allHtml = '';
            SECTIONS.forEach(sec => {
                const title = (this.lang === 'en') ? sec.enTitle : sec.urTitle;
                const body = (this.lang === 'en') ? sec.enHtml : sec.urHtml;
                allHtml += `
                    <div style="margin-bottom:22px; page-break-inside:avoid;">
                        <h2 style="margin:0 0 10px 0; color:#1e3a8a; font-size:17px; border-bottom:2px solid #cbd5e1; padding-bottom:5px;">${title}</h2>
                        ${body}
                    </div>
                `;
            });

            const printWin = window.open('', '_blank', 'width=1000,height=780');
            if (!printWin) { window.print(); return; }
            printWin.document.write(`<!DOCTYPE html>
<html lang="${this.lang}" dir="${ui.dir}">
<head>
    <meta charset="UTF-8">
    <title>${ui.title}</title>
    <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css">
    <style>
        @page { size: A4 portrait; margin: 12mm; }
        body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; color: #1e293b; background: #ffffff; margin: 0; padding: 10px; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
        .ug-header { background: #1e3a8a; color: #ffffff; padding: 16px 20px; border-radius: 8px; margin-bottom: 18px; }
        .ug-card { break-inside: avoid; }
        .ug-card-body { display: block !important; }
        .ug-chevron { display: none !important; }
    </style>
</head>
<body>
    <div class="ug-header">
        <h1 style="margin:0; font-size:20px;">${ui.title}</h1>
        <p style="margin:4px 0 0; font-size:12.5px; color:#cbd5e1;">${ui.subtitle}</p>
    </div>
    ${allHtml}
    <div style="text-align:center; font-size:12px; color:#64748b; border-top:1px solid #cbd5e1; padding-top:10px; margin-top:16px;">${ui.footerNote}</div>
</body>
</html>`);
            printWin.document.close();
            printWin.focus();
            setTimeout(() => { printWin.print(); }, 350);
        }
    };

    // Global aliases for compatibility
    window.switchGuideTab = function(id) { window.ERPUserGuideModule.switchTab(id); };
    window.printUserGuideSection = function() { window.ERPUserGuideModule.printGuide(); };
})();

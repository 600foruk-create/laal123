<?php
require_once __DIR__ . '/api/db_config.php';

$companyName = 'Customer Portal';
$companyLogo = '';
$portalDisabled = false;
try {
    $cid = intval($_SESSION['cp_company_id'] ?? 1);
    $st = $pdo->prepare("SELECT name, logo_data FROM companies WHERE id = ? LIMIT 1");
    $st->execute([$cid]);
    $row = $st->fetch(PDO::FETCH_ASSOC);
    if ($row) {
        if (!empty($row['name'])) $companyName = $row['name'];
        if (!empty($row['logo_data'])) $companyLogo = $row['logo_data'];
    }
    $cpModSt = $pdo->prepare("SELECT setting_value FROM settings WHERE setting_key = 'module_customer_portal_enabled' AND (company_id = ? OR company_id = 0) ORDER BY company_id DESC, id DESC LIMIT 1");
    $cpModSt->execute([$cid]);
    $cpModVal = $cpModSt->fetchColumn();
    if ($cpModVal !== false && strval($cpModVal) === '0') {
        $portalDisabled = true;
    }
} catch (Exception $e) {}
if (!$companyLogo && file_exists(__DIR__ . '/assets/logos/logo.png')) {
    $companyLogo = 'assets/logos/logo.png';
}
?>
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">
    <meta name="theme-color" content="#134E4A">
    <meta name="apple-mobile-web-app-capable" content="yes">
    <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
    <link rel="manifest" href="cportal_manifest.php">
    <link rel="apple-touch-icon" href="assets/logos/favicon.png">
    <link rel="icon" type="image/png" href="assets/logos/favicon.png">
    <title><?php echo htmlspecialchars($companyName); ?> - Customer Portal</title>
    <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css">
    <style>
        :root {
            --cp-primary: #134E4A;
            --cp-primary-dark: #0F3D39;
            --cp-accent: #0F766E;
            --cp-bg: #f1f5f9;
            --cp-card: #ffffff;
            --cp-border: #cbd5e1;
            --cp-text: #0f172a;
            --cp-muted: #64748b;
        }
        * { box-sizing: border-box; -webkit-tap-highlight-color: transparent; }
        body {
            margin: 0;
            padding: 0;
            background: var(--cp-bg);
            color: var(--cp-text);
            font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
            font-size: 14px;
        }

        /* LOGIN VIEW */
        #cpLoginView {
            min-height: 100vh;
            display: flex;
            align-items: center;
            justify-content: center;
            padding: 16px;
            background: linear-gradient(135deg, var(--cp-primary) 0%, #0f172a 100%);
        }
        .cp-login-card {
            width: 100%;
            max-width: 400px;
            background: #ffffff;
            border-radius: 14px;
            padding: 24px 22px;
            box-shadow: 0 20px 50px rgba(0,0,0,0.3);
        }
        .cp-login-logo {
            display: flex;
            flex-direction: column;
            align-items: center;
            text-align: center;
            margin-bottom: 20px;
        }
        .cp-login-logo img {
            max-height: 60px;
            max-width: 180px;
            object-fit: contain;
            margin-bottom: 8px;
        }
        .cp-login-logo h2 {
            margin: 0;
            font-size: 18px;
            color: var(--cp-primary);
            font-weight: 800;
        }
        .cp-login-logo p {
            margin: 4px 0 0;
            font-size: 12px;
            color: var(--cp-muted);
        }
        .cp-field { margin-bottom: 14px; }
        .cp-field label {
            display: block;
            font-size: 12.5px;
            font-weight: 700;
            color: #334155;
            margin-bottom: 5px;
        }
        .cp-input {
            width: 100%;
            height: 42px;
            padding: 0 12px;
            border: 1.5px solid var(--cp-border);
            border-radius: 8px;
            font-size: 14px;
            outline: none;
            background: #ffffff;
        }
        .cp-input:focus { border-color: var(--cp-primary); }
        .cp-btn-primary {
            width: 100%;
            height: 44px;
            background: var(--cp-primary);
            color: #ffffff;
            border: none;
            border-radius: 8px;
            font-size: 14.5px;
            font-weight: 700;
            cursor: pointer;
            display: inline-flex;
            align-items: center;
            justify-content: center;
            gap: 8px;
        }
        .cp-btn-primary:hover { background: var(--cp-primary-dark); }

        /* APP SHELL */
        #cpAppView {
            display: none;
            min-height: 100vh;
            flex-direction: column;
            padding-bottom: 72px; /* space for mobile bottom nav */
        }
        .cp-topbar {
            background: var(--cp-primary);
            color: #ffffff;
            padding: 10px 16px;
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 10px;
            position: sticky;
            top: 0;
            z-index: 50;
            box-shadow: 0 2px 8px rgba(0,0,0,0.15);
        }
        .cp-top-brand {
            display: flex;
            align-items: center;
            gap: 10px;
            min-width: 0;
        }
        .cp-top-brand img {
            height: 36px;
            width: auto;
            max-width: 80px;
            object-fit: contain;
            background: #fff;
            border-radius: 6px;
            padding: 2px 5px;
            flex-shrink: 0;
        }
        .cp-top-brand .cp-cust-name {
            font-size: 13.5px;
            font-weight: 700;
            line-height: 1.25;
            word-break: break-word;
        }
        .cp-top-brand .cp-comp-sub {
            font-size: 11px;
            color: rgba(255,255,255,0.85);
            line-height: 1.2;
            word-break: break-word;
        }
        .cp-logout-btn {
            background: rgba(255,255,255,0.16);
            color: #fff;
            border: 1px solid rgba(255,255,255,0.3);
            padding: 6px 11px;
            border-radius: 6px;
            font-size: 12px;
            font-weight: 700;
            cursor: pointer;
            flex-shrink: 0;
        }

        /* DESKTOP TOP TABS */
        .cp-desktop-tabs {
            background: #ffffff;
            border-bottom: 1px solid var(--cp-border);
            padding: 0 16px;
            display: flex;
            gap: 6px;
        }
        .cp-dtab {
            background: none;
            border: none;
            border-bottom: 3px solid transparent;
            padding: 11px 16px;
            font-size: 13px;
            font-weight: 600;
            color: var(--cp-muted);
            cursor: pointer;
            display: inline-flex;
            align-items: center;
            gap: 7px;
        }
        .cp-dtab.active {
            color: var(--cp-primary);
            border-bottom-color: var(--cp-primary);
            font-weight: 700;
        }

        /* MOBILE BOTTOM NAV */
        .cp-bottom-nav {
            display: none;
            position: fixed;
            bottom: 0;
            left: 0;
            right: 0;
            height: 62px;
            background: #ffffff;
            border-top: 1px solid var(--cp-border);
            z-index: 60;
            box-shadow: 0 -2px 10px rgba(0,0,0,0.06);
        }
        .cp-bnav-btn {
            flex: 1;
            background: none;
            border: none;
            display: flex;
            flex-direction: column;
            align-items: center;
            justify-content: center;
            gap: 3px;
            font-size: 11px;
            font-weight: 600;
            color: var(--cp-muted);
            cursor: pointer;
            padding: 4px 2px;
        }
        .cp-bnav-btn i { font-size: 18px; }
        .cp-bnav-btn.active { color: var(--cp-primary); font-weight: 700; }

        .cp-container {
            width: 100%;
            max-width: 1140px;
            margin: 0 auto;
            padding: 14px 16px;
        }
        .cp-pane { display: none; }
        .cp-pane.active { display: block; }

        /* KPI CARDS */
        .cp-kpi-grid {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(175px, 1fr));
            gap: 10px;
            margin-bottom: 14px;
        }
        .cp-kpi {
            background: #fff;
            border: 1px solid var(--cp-border);
            border-radius: 10px;
            padding: 12px 14px;
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 10px;
        }
        .cp-kpi-icon {
            width: 38px; height: 38px; border-radius: 9px; flex-shrink: 0;
            display: flex; align-items: center; justify-content: center; font-size: 16px;
        }
        .cp-kpi-lbl { font-size: 11.5px; color: var(--cp-muted); font-weight: 600; }
        .cp-kpi-val { font-size: 18px; font-weight: 800; color: var(--cp-text); margin-top: 3px; }

        /* MODERN DASHBOARD HERO & 2-COL GRID */
        .cp-hero-card {
            background: linear-gradient(135deg, var(--cp-primary) 0%, #0f172a 100%);
            color: #ffffff;
            border-radius: 12px;
            padding: 16px 18px;
            margin-bottom: 14px;
            display: flex;
            justify-content: space-between;
            align-items: center;
            flex-wrap: wrap;
            gap: 12px;
        }
        .cp-dash-grid {
            display: grid;
            grid-template-columns: 1.55fr 1fr;
            gap: 14px;
            align-items: start;
        }
        @media (max-width: 900px) {
            .cp-dash-grid { grid-template-columns: 1fr; }
        }

        /* NOTIFICATION BELL & TOASTS */
        .cp-bell-wrap { position: relative; }
        .cp-bell-btn {
            background: rgba(255,255,255,0.16);
            color: #fff;
            border: 1px solid rgba(255,255,255,0.3);
            width: 34px; height: 34px;
            border-radius: 8px;
            cursor: pointer;
            display: inline-flex; align-items: center; justify-content: center;
            font-size: 15px;
            position: relative;
        }
        .cp-bell-badge {
            position: absolute; top: -5px; right: -5px;
            background: #ef4444; color: #fff;
            font-size: 10px; font-weight: 800;
            min-width: 17px; height: 17px; border-radius: 99px;
            display: none; align-items: center; justify-content: center; padding: 0 4px;
            border: 1.5px solid var(--cp-primary);
        }
        .cp-notif-panel {
            display: none; position: absolute; right: 0; top: calc(100% + 8px);
            width: 310px; max-width: calc(100vw - 24px); max-height: 360px; overflow-y: auto;
            background: #fff; color: #0f172a; border: 1px solid #cbd5e1;
            border-radius: 10px; box-shadow: 0 14px 35px rgba(0,0,0,0.22); z-index: 120;
        }
        .cp-notif-panel.open { display: block; }
        .cp-toast-wrap {
            position: fixed; right: 16px; bottom: 20px; z-index: 9999;
            display: flex; flex-direction: column; gap: 8px; max-width: 330px;
        }
        @media (max-width: 768px) {
            .cp-toast-wrap { bottom: 72px; right: 10px; left: 10px; max-width: none; }
        }
        .cp-toast {
            background: #0f172a; color: #fff; border-left: 4px solid #10b981;
            padding: 11px 14px; border-radius: 8px; box-shadow: 0 10px 25px rgba(0,0,0,0.25);
            font-size: 12.5px; display: flex; align-items: flex-start; gap: 10px;
            animation: cpSlideIn 0.25s ease;
        }
        @keyframes cpSlideIn { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: translateY(0); } }

        .cp-card {
            background: #fff;
            border: 1px solid var(--cp-border);
            border-radius: 10px;
            padding: 14px;
            margin-bottom: 14px;
        }
        .cp-card-title {
            font-size: 15px;
            font-weight: 700;
            color: var(--cp-primary);
            margin: 0 0 10px 0;
            display: flex;
            align-items: center;
            justify-content: space-between;
            flex-wrap: wrap;
            gap: 8px;
        }

        /* ORDER ITEM PICKER */
        .cp-item-search-wrap { position: relative; margin-bottom: 12px; }
        .cp-item-results {
            position: absolute;
            top: 100%;
            left: 0;
            right: 0;
            max-height: 260px;
            overflow-y: auto;
            background: #fff;
            border: 1.5px solid var(--cp-primary);
            border-radius: 8px;
            box-shadow: 0 10px 25px rgba(0,0,0,0.15);
            z-index: 40;
            display: none;
        }
        .cp-item-opt {
            padding: 10px 12px;
            border-bottom: 1px solid #f1f5f9;
            cursor: pointer;
            display: flex;
            justify-content: space-between;
            align-items: center;
            gap: 8px;
        }
        .cp-item-opt:hover { background: #f0fdf4; }

        /* CART LINES */
        .cp-cart-card {
            border: 1px solid #e2e8f0;
            border-radius: 8px;
            padding: 10px 12px;
            margin-bottom: 8px;
            background: #f8fafc;
        }
        .cp-qty-input {
            width: 84px;
            height: 34px;
            text-align: center;
            font-weight: 700;
            font-size: 14px;
            border: 1.5px solid var(--cp-primary);
            border-radius: 6px;
            background: #fff;
        }
        .cp-order-footer {
            background: var(--cp-primary);
            color: #fff;
            border-radius: 10px;
            padding: 12px 14px;
            display: flex;
            justify-content: space-between;
            align-items: center;
            flex-wrap: wrap;
            gap: 10px;
        }

        /* BADGES */
        .cp-badge {
            display: inline-block;
            padding: 3px 9px;
            border-radius: 12px;
            font-size: 11px;
            font-weight: 700;
        }
        .cp-b-pending { background: #fef3c7; color: #92400e; }
        .cp-b-progress { background: #dbeafe; color: #1e40af; }
        .cp-b-delivered { background: #dcfce7; color: #15803d; }
        .cp-b-completed { background: #065f46; color: #ffffff; }
        .cp-b-rejected { background: #fee2e2; color: #b91c1c; }

        /* TCS / LCS STYLE TRACKING STEPPER */
        .cp-tracker {
            display: flex;
            align-items: flex-start;
            justify-content: space-between;
            position: relative;
            margin: 14px 4px 12px;
            padding: 0;
        }
        .cp-tracker-line {
            position: absolute;
            top: 16px;
            left: 12%;
            right: 12%;
            height: 3px;
            background: #e2e8f0;
            z-index: 1;
            border-radius: 3px;
        }
        .cp-tracker-line-fill {
            height: 100%;
            background: #10b981;
            border-radius: 3px;
            transition: width 0.35s ease;
        }
        .cp-step {
            flex: 1;
            display: flex;
            flex-direction: column;
            align-items: center;
            text-align: center;
            position: relative;
            z-index: 2;
        }
        .cp-step-dot {
            width: 32px;
            height: 32px;
            border-radius: 50%;
            background: #ffffff;
            border: 2.5px solid #cbd5e1;
            color: #94a3b8;
            display: flex;
            align-items: center;
            justify-content: center;
            font-size: 13px;
            transition: all 0.25s ease;
        }
        .cp-step.done .cp-step-dot {
            background: #10b981;
            border-color: #10b981;
            color: #ffffff;
        }
        .cp-step.current .cp-step-dot {
            background: var(--cp-primary);
            border-color: var(--cp-primary);
            color: #ffffff;
            box-shadow: 0 0 0 4px rgba(15, 118, 110, 0.2);
        }
        .cp-step-lbl {
            margin-top: 5px;
            font-size: 11px;
            font-weight: 700;
            color: #64748b;
        }
        .cp-step.done .cp-step-lbl { color: #047857; }
        .cp-step.current .cp-step-lbl { color: var(--cp-primary); }
        .cp-step-sub {
            font-size: 10px;
            color: #94a3b8;
            margin-top: 1px;
        }

        /* LEDGER TABLE */
        .cp-table-wrap { overflow-x: auto; border: 1px solid #e2e8f0; border-radius: 8px; }
        .cp-table { width: 100%; border-collapse: collapse; font-size: 12.5px; }
        .cp-table th {
            background: var(--cp-primary);
            color: #fff;
            padding: 8px 10px;
            text-align: left;
            white-space: nowrap;
        }
        .cp-table td {
            padding: 7px 10px;
            border-bottom: 1px solid #e2e8f0;
        }
        #cpLedgerTbody tr:nth-child(even) { background: #f8fafc; }
        .cp-table tfoot td {
            background: #f1f5f9;
            border-top: 2px solid #cbd5e1;
            font-weight: 800;
            color: #0f172a;
        }
        .cp-mob-dr { display: none; }
        .cp-date-short { display: none; }

        @media (max-width: 768px) {
            .cp-table { font-size: 9.5px; table-layout: fixed; width: 100%; }
            .cp-table th, .cp-table td { padding: 5px 3px; word-break: break-word; }
            .cp-col-tran, .cp-col-ref, .cp-col-status { display: none !important; }
            .cp-col-date { width: 58px; white-space: nowrap !important; }
            .cp-date-full { display: none; }
            .cp-date-short { display: inline; }
            .cp-col-amt { width: 64px; }
            .cp-mob-dr { display: block; font-size: 8.5px; font-weight: 700; margin-top: 1px; }
            .cp-led-filter-row { flex-wrap: nowrap !important; gap: 4px !important; }
            .cp-led-filter-row .cp-led-lbl { font-size: 11px !important; gap: 3px !important; flex-shrink: 0; }
            .cp-led-filter-row .cp-led-lbl span { display: none; }
            .cp-led-filter-row .cp-input { width: auto !important; flex: 1 1 0 !important; min-width: 0 !important; height: 30px !important; font-size: 10.5px !important; padding: 0 3px !important; }
            .cp-led-filter-row .cp-led-to { font-size: 11px !important; flex-shrink: 0; }
            .cp-led-filter-row .cp-led-disp-btn { height: 30px !important; padding: 0 8px !important; font-size: 11px !important; flex-shrink: 0; }
            .cp-desktop-tabs { display: none; }
            .cp-bottom-nav { display: flex; }
            .cp-topbar { padding: 8px 10px; gap: 8px; }
            .cp-top-brand img { height: 32px; }
            .cp-top-brand .cp-cust-name { font-size: 12px; }
            .cp-top-brand .cp-comp-sub { font-size: 10px; }
            .cp-logout-btn { padding: 5px 8px; font-size: 11px; }
            .cp-bell-btn { width: 30px; height: 30px; font-size: 13px; }
            #cpAppView { padding-bottom: 88px; }
            .cp-container { padding: 10px 10px; }
            .cp-kpi-grid { grid-template-columns: repeat(2, 1fr); gap: 8px; }
            .cp-kpi { padding: 10px 11px; }
            .cp-kpi-val { font-size: 14.5px; }
            .cp-kpi-icon { width: 32px; height: 32px; font-size: 14px; }
            .cp-notif-panel {
                position: fixed !important;
                left: 10px !important;
                right: 10px !important;
                top: 58px !important;
                width: auto !important;
                max-width: none !important;
            }
        }
        @media (min-width: 769px) {
            #cpAppView { padding-bottom: 20px; }
        }
        @media print {
            .no-print, .cp-topbar, .cp-desktop-tabs, .cp-bottom-nav { display: none !important; }
            body { background: #fff; }
            .cp-card { border: none; padding: 0; }
        }
    </style>
</head>
<body>
<?php if ($portalDisabled): ?>
    <div id="cpLoginView">
        <div class="cp-login-card" style="text-align:center;">
            <div class="cp-login-logo">
                <?php if ($companyLogo): ?>
                    <img src="<?php echo htmlspecialchars($companyLogo); ?>" alt="Logo">
                <?php else: ?>
                    <i class="fas fa-industry" style="font-size:40px; color:var(--cp-primary); margin-bottom:8px;"></i>
                <?php endif; ?>
                <h2><?php echo htmlspecialchars($companyName); ?></h2>
                <p>Customer Self-Service &amp; Order Portal</p>
            </div>
            <div style="background:#fffbeb; border:1.5px solid #fde68a; border-radius:10px; padding:16px 14px; color:#92400e;">
                <i class="fas fa-lock" style="font-size:28px; color:#d97706; margin-bottom:8px;"></i>
                <div style="font-weight:800; font-size:15px; margin-bottom:4px;">Customer Portal Disabled</div>
                <div style="font-size:12.5px; color:#78350f;">Customer Portal is currently disabled by Administrator. Please contact company support for assistance.</div>
            </div>
        </div>
    </div>
</body>
</html>
<?php exit; endif; ?>

    <!-- 1. CUSTOMER LOGIN VIEW -->
    <div id="cpLoginView">
        <div class="cp-login-card">
            <div class="cp-login-logo">
                <?php if ($companyLogo): ?>
                    <img src="<?php echo htmlspecialchars($companyLogo); ?>" alt="Logo">
                <?php else: ?>
                    <i class="fas fa-industry" style="font-size:40px; color:var(--cp-primary); margin-bottom:8px;"></i>
                <?php endif; ?>
                <h2><?php echo htmlspecialchars($companyName); ?></h2>
                <p>Customer Self-Service &amp; Order Portal</p>
            </div>

            <form onsubmit="window.cpDoLogin(event)">
                <div class="cp-field">
                    <label>Customer User ID</label>
                    <input type="text" id="cpLoginUser" class="cp-input" placeholder="Enter your User ID" autocomplete="username" required>
                </div>
                <div class="cp-field">
                    <label>Password</label>
                    <div style="position:relative;">
                        <input type="password" id="cpLoginPass" class="cp-input" placeholder="Enter your password" autocomplete="current-password" style="padding-right:42px;" required>
                        <button type="button" onclick="var p=document.getElementById('cpLoginPass'); p.type=(p.type==='password'?'text':'password');" style="position:absolute; right:10px; top:50%; transform:translateY(-50%); background:none; border:none; color:#64748b; font-size:16px; cursor:pointer;">
                            <i class="fas fa-eye"></i>
                        </button>
                    </div>
                </div>
                <div id="cpLoginErr" style="display:none; background:#fef2f2; color:#dc2626; border:1px solid #fecaca; border-radius:6px; padding:8px 10px; font-size:12.5px; font-weight:600; margin-bottom:12px;"></div>
                <button type="submit" id="cpLoginBtn" class="cp-btn-primary">
                    <i class="fas fa-sign-in-alt"></i> Log In to Portal
                </button>
            </form>
        </div>
    </div>

    <!-- 2. CUSTOMER PORTAL APP VIEW -->
    <div id="cpAppView">
        <div class="cp-topbar">
            <div class="cp-top-brand">
                <?php if ($companyLogo): ?>
                    <img src="<?php echo htmlspecialchars($companyLogo); ?>" alt="Logo">
                <?php endif; ?>
                <div style="min-width:0;">
                    <div class="cp-cust-name" id="cpHeaderCustName">Customer</div>
                    <div class="cp-comp-sub" id="cpHeaderCompName"><?php echo htmlspecialchars($companyName); ?></div>
                </div>
            </div>
            <div style="display:flex; align-items:center; gap:6px; flex-shrink:0;">
                <button type="button" id="cpInstallBtn" onclick="window.cpInstallApp()" class="cp-bell-btn" style="display:none; width:auto; padding:0 9px; font-size:11.5px; font-weight:700; gap:5px; background:#10b981; border-color:#10b981;" title="Install Mobile App">
                    <i class="fas fa-mobile-alt"></i> <span>App</span>
                </button>
                <button type="button" class="cp-bell-btn" onclick="window.cpOpenPwdModal()" title="Change Password">
                    <i class="fas fa-key"></i>
                </button>
                <div class="cp-bell-wrap">
                    <button type="button" class="cp-bell-btn" onclick="window.cpToggleNotifPanel(event)" title="Order Notifications">
                        <i class="fas fa-bell"></i>
                        <span id="cpBellBadge" class="cp-bell-badge">0</span>
                    </button>
                    <div id="cpNotifPanel" class="cp-notif-panel">
                        <div style="padding:10px 12px; border-bottom:1px solid #e2e8f0; display:flex; justify-content:space-between; align-items:center; background:#f8fafc;">
                            <strong style="font-size:12.5px; color:var(--cp-primary);"><i class="fas fa-bell"></i> Order Notifications</strong>
                            <button type="button" onclick="window.cpMarkAllNotifsRead()" style="background:none; border:none; color:#0284c7; font-size:11px; font-weight:700; cursor:pointer;">Mark Read</button>
                        </div>
                        <div id="cpNotifPanelList" style="padding:8px 10px; font-size:12px; color:#475569;">No notifications yet.</div>
                    </div>
                </div>
                <button type="button" class="cp-logout-btn" onclick="window.cpDoLogout()">
                    <i class="fas fa-sign-out-alt"></i> Logout
                </button>
            </div>
        </div>

        <div class="cp-desktop-tabs">
            <button type="button" class="cp-dtab active" data-pane="home" onclick="window.cpSwitchPane('home')"><i class="fas fa-home"></i> Dashboard</button>
            <button type="button" class="cp-dtab" data-pane="order" onclick="window.cpSwitchPane('order')"><i class="fas fa-cart-plus"></i> Place Order</button>
            <button type="button" class="cp-dtab" data-pane="orders" onclick="window.cpSwitchPane('orders')"><i class="fas fa-clipboard-list"></i> My Orders</button>
            <button type="button" class="cp-dtab" data-pane="rates" onclick="window.cpSwitchPane('rates')"><i class="fas fa-tags"></i> My Price List</button>
            <button type="button" class="cp-dtab" data-pane="ledger" onclick="window.cpSwitchPane('ledger')"><i class="fas fa-book"></i> Account Ledger</button>
        </div>

        <div class="cp-container">
            <!-- PANE: HOME -->
            <div id="cpPaneHome" class="cp-pane active">
                <div class="cp-hero-card">
                    <div>
                        <div style="font-size:11.5px; color:#a7f3d0; font-weight:600; margin-bottom:2px;">Welcome back to Customer Portal</div>
                        <h2 id="cpHeroCustTitle" style="margin:0; font-size:18px; font-weight:800;">Customer Dashboard</h2>
                    </div>
                    <div style="display:flex; align-items:center; gap:10px; flex-wrap:wrap;">
                        <button type="button" onclick="window.cpSwitchPane('order')" style="background:#10b981; color:#fff; border:none; padding:9px 16px; border-radius:8px; font-size:13px; font-weight:700; cursor:pointer; display:inline-flex; align-items:center; gap:6px;">
                            <i class="fas fa-cart-plus"></i> Place New Order
                        </button>
                        <button type="button" onclick="window.cpSwitchPane('ledger')" style="background:rgba(255,255,255,0.16); color:#fff; border:1px solid rgba(255,255,255,0.3); padding:9px 14px; border-radius:8px; font-size:13px; font-weight:700; cursor:pointer; display:inline-flex; align-items:center; gap:6px;">
                            <i class="fas fa-book"></i> My Ledger
                        </button>
                    </div>
                </div>

                <div class="cp-kpi-grid">
                    <div class="cp-kpi" style="cursor:pointer;" onclick="window.cpSwitchPane('ledger')">
                        <div>
                            <div class="cp-kpi-lbl">Account Balance</div>
                            <div class="cp-kpi-val" id="cpKpiBalance" style="color:#0f766e;">Rs. 0</div>
                        </div>
                        <div class="cp-kpi-icon" style="background:#f0fdfa; color:#0f766e;"><i class="fas fa-wallet"></i></div>
                    </div>
                    <div class="cp-kpi" style="cursor:pointer;" onclick="window.cpSwitchPane('orders')">
                        <div>
                            <div class="cp-kpi-lbl">Pending Orders</div>
                            <div class="cp-kpi-val" id="cpKpiPending" style="color:#b45309;">0</div>
                        </div>
                        <div class="cp-kpi-icon" style="background:#fffbeb; color:#d97706;"><i class="fas fa-clock"></i></div>
                    </div>
                    <div class="cp-kpi" style="cursor:pointer;" onclick="window.cpSwitchPane('orders')">
                        <div>
                            <div class="cp-kpi-lbl">In Progress</div>
                            <div class="cp-kpi-val" id="cpKpiProgress" style="color:#1d4ed8;">0</div>
                        </div>
                        <div class="cp-kpi-icon" style="background:#eff6ff; color:#2563eb;"><i class="fas fa-cogs"></i></div>
                    </div>
                    <div class="cp-kpi" style="cursor:pointer;" onclick="window.cpSwitchPane('orders')">
                        <div>
                            <div class="cp-kpi-lbl">Delivered / Completed</div>
                            <div class="cp-kpi-val" id="cpKpiDelivered" style="color:#15803d;">0</div>
                        </div>
                        <div class="cp-kpi-icon" style="background:#f0fdf4; color:#16a34a;"><i class="fas fa-truck"></i></div>
                    </div>
                </div>

                <div class="cp-dash-grid">
                    <div class="cp-card">
                        <div class="cp-card-title">
                            <span><i class="fas fa-shipping-fast"></i> Recent Orders &amp; Tracking</span>
                            <button type="button" onclick="window.cpSwitchPane('orders')" style="background:none; border:none; color:#0284c7; font-size:12px; font-weight:700; cursor:pointer;">View All &rarr;</button>
                        </div>
                        <div id="cpHomeRecentOrders" style="color:var(--cp-muted); font-size:13px;">Loading...</div>
                    </div>

                    <div style="display:flex; flex-direction:column; gap:14px;">
                        <div class="cp-card" style="margin-bottom:0;">
                            <div class="cp-card-title"><span><i class="fas fa-bell"></i> Order Notifications</span></div>
                            <div id="cpHomeNotifFeed" style="font-size:12.5px; color:#475569;">Checking updates...</div>
                        </div>

                        <div class="cp-card" style="margin-bottom:0;">
                            <div class="cp-card-title">
                                <span><i class="fas fa-file-invoice-dollar"></i> Recent Activity</span>
                                <button type="button" onclick="window.cpSwitchPane('ledger')" style="background:none; border:none; color:#0284c7; font-size:12px; font-weight:700; cursor:pointer;">Full Ledger &rarr;</button>
                            </div>
                            <div id="cpHomeRecentTx" style="font-size:12px; color:#475569;">Loading...</div>
                        </div>
                    </div>
                </div>
            </div>

            <!-- PANE: PLACE ORDER -->
            <div id="cpPaneOrder" class="cp-pane">
                <div class="cp-card">
                    <div class="cp-card-title">
                        <span><i class="fas fa-cart-plus"></i> Place New Order</span>
                        <span style="font-size:11.5px; color:var(--cp-muted); font-weight:500;">Rates are auto-loaded for your account</span>
                    </div>

                    <!-- Category Filter (Checkbox + Main/Sub Category Dropdowns) -->
                    <div style="background:#f8fafc; border:1px solid #e2e8f0; border-radius:8px; padding:10px 12px; margin-bottom:10px; display:flex; flex-wrap:wrap; align-items:center; gap:10px;">
                        <label style="display:inline-flex; align-items:center; gap:6px; font-weight:700; font-size:13px; color:#334155; cursor:pointer;">
                            <input type="checkbox" id="cpChkCatFilter" onchange="window.cpToggleCatFilter(this.checked)" style="width:16px; height:16px; cursor:pointer;">
                            <span>Filter by Category (Pipes / Fittings)</span>
                        </label>
                        <div id="cpCatSelectWrap" style="display:none; flex:1; min-width:220px; gap:8px; flex-wrap:wrap;">
                            <select id="cpMainCatSel" class="cp-input" onchange="window.cpOnMainCatChange()" style="flex:1; min-width:140px; height:36px; font-size:13px;">
                                <option value="">All Categories (Pipes / Fittings)</option>
                            </select>
                            <select id="cpSubCatSel" class="cp-input" onchange="window.cpFilterItems(document.getElementById('cpItemSearch').value)" style="flex:1; min-width:140px; height:36px; font-size:13px;">
                                <option value="">All Sub-Categories</option>
                            </select>
                        </div>
                    </div>

                    <div class="cp-item-search-wrap">
                        <input type="text" id="cpItemSearch" class="cp-input" placeholder="Search item (e.g. 2m for 2&quot; Master, elbow, pipe)..." oninput="window.cpFilterItems(this.value)" onfocus="window.cpFilterItems(this.value)">
                        <div id="cpItemResults" class="cp-item-results"></div>
                    </div>

                    <div id="cpCartList">
                        <div style="text-align:center; padding:24px; color:var(--cp-muted); border:1px dashed var(--cp-border); border-radius:8px;">
                            Search and tap any item above to add it to your order.
                        </div>
                    </div>

                    <div style="margin-top:10px;">
                        <input type="text" id="cpOrderRemarks" class="cp-input" placeholder="Delivery note / remarks (optional)..." style="height:38px;">
                    </div>

                    <div class="cp-order-footer" style="margin-top:12px;">
                        <div style="display:flex; gap:14px; flex-wrap:wrap; font-size:13px;">
                            <div>Qty: <strong id="cpCartTotQty">0</strong></div>
                            <div>Weight: <strong id="cpCartTotWeight">0.00 KG</strong></div>
                            <div>Total: <strong id="cpCartTotAmt">Rs. 0.00</strong></div>
                        </div>
                        <button type="button" id="cpSubmitOrderBtn" onclick="window.cpSubmitOrder()" style="background:#10b981; color:#fff; border:none; padding:10px 18px; border-radius:8px; font-size:13.5px; font-weight:700; cursor:pointer;">
                            <i class="fas fa-paper-plane"></i> Submit Order
                        </button>
                    </div>
                </div>
            </div>

            <!-- PANE: MY ORDERS -->
            <div id="cpPaneOrders" class="cp-pane">
                <div class="cp-card">
                    <div class="cp-card-title">
                        <span><i class="fas fa-clipboard-list"></i> My Orders</span>
                        <button type="button" onclick="window.cpLoadOrders()" style="background:#f1f5f9; border:1px solid #cbd5e1; color:#334155; padding:5px 10px; border-radius:6px; font-size:12px; font-weight:600; cursor:pointer;">
                            <i class="fas fa-sync-alt"></i> Refresh
                        </button>
                    </div>
                    <div id="cpOrdersList">Loading orders...</div>
                </div>
            </div>

            <!-- PANE: MY PRICE LIST -->
            <div id="cpPaneRates" class="cp-pane">
                <div class="cp-card">
                    <div class="cp-card-title">
                        <span><i class="fas fa-tags"></i> My Price List</span>
                        <button type="button" class="no-print" onclick="window.print()" style="background:var(--cp-primary); color:#fff; border:none; padding:6px 12px; border-radius:6px; font-size:12px; font-weight:600; cursor:pointer;">
                            <i class="fas fa-print"></i> Print / Save PDF
                        </button>
                    </div>
                    <div class="no-print" style="display:flex; gap:8px; flex-wrap:wrap; margin-bottom:10px;">
                        <input type="text" id="cpRateSearch" class="cp-input" placeholder="Search item name (e.g. 2m, elbow)..." oninput="window.cpRenderRates()" style="flex:1; min-width:170px; height:36px; font-size:13px;">
                        <select id="cpRateCatSel" class="cp-input" onchange="window.cpRenderRates()" style="width:180px; height:36px; font-size:12.5px;">
                            <option value="">All Categories</option>
                        </select>
                    </div>
                    <div class="cp-table-wrap">
                        <table class="cp-table">
                            <thead>
                                <tr>
                                    <th>Item Name</th>
                                    <th style="text-align:center;">Unit</th>
                                    <th style="text-align:right;">Wt (KG)</th>
                                    <th style="text-align:right;">Your Rate</th>
                                </tr>
                            </thead>
                            <tbody id="cpRatesTbody">
                                <tr><td colspan="4" style="text-align:center; padding:18px; color:var(--cp-muted);">Loading price list...</td></tr>
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>

            <!-- PANE: ACCOUNT LEDGER -->
            <div id="cpPaneLedger" class="cp-pane">
                <div class="cp-card">
                    <div class="cp-card-title">
                        <span><i class="fas fa-book"></i> My Account Ledger</span>
                        <button type="button" class="no-print" onclick="window.print()" style="background:var(--cp-primary); color:#fff; border:none; padding:6px 12px; border-radius:6px; font-size:12px; font-weight:600; cursor:pointer;">
                            <i class="fas fa-print"></i> Print / Save PDF
                        </button>
                    </div>

                    <div class="no-print cp-led-filter-row" style="display:flex; gap:8px; align-items:center; flex-wrap:wrap; margin-bottom:12px;">
                        <label class="cp-led-lbl" style="display:inline-flex; align-items:center; gap:5px; font-weight:700; font-size:12.5px; color:#334155; cursor:pointer;" title="Filter by Date">
                            <input type="checkbox" id="cpLedChkPeriod" onchange="window.cpToggleLedgerPeriod(this.checked)" style="width:15px; height:15px; cursor:pointer;">
                            <span>Period From</span>
                        </label>
                        <input type="date" id="cpLedFrom" class="cp-input" style="width:140px; height:34px; font-size:12.5px;" disabled>
                        <span class="cp-led-to" style="font-weight:600; color:var(--cp-muted);">to</span>
                        <input type="date" id="cpLedTo" class="cp-input" style="width:140px; height:34px; font-size:12.5px;" disabled>
                        <button type="button" class="cp-led-disp-btn" onclick="window.cpLoadLedger()" style="background:var(--cp-primary); color:#fff; border:none; height:34px; padding:0 14px; border-radius:6px; font-size:12.5px; font-weight:700; cursor:pointer;">
                            Display
                        </button>
                    </div>

                    <div class="cp-kpi-grid" style="margin-bottom:12px;">
                        <div class="cp-kpi" style="display:block;"><div class="cp-kpi-lbl">Opening</div><div class="cp-kpi-val" id="cpLedOpen" style="font-size:14.5px;">Rs. 0</div></div>
                        <div class="cp-kpi" style="display:block;"><div class="cp-kpi-lbl">Total Debit</div><div class="cp-kpi-val" id="cpLedDeb" style="font-size:14.5px; color:#dc2626;">Rs. 0</div></div>
                        <div class="cp-kpi" style="display:block;"><div class="cp-kpi-lbl">Total Credit</div><div class="cp-kpi-val" id="cpLedCred" style="font-size:14.5px; color:#15803d;">Rs. 0</div></div>
                        <div class="cp-kpi" style="display:block;"><div class="cp-kpi-lbl">Closing Balance</div><div class="cp-kpi-val" id="cpLedClose" style="font-size:14.5px; color:var(--cp-primary);">Rs. 0</div></div>
                    </div>

                    <div class="cp-table-wrap">
                        <table class="cp-table">
                            <thead>
                                <tr>
                                    <th class="cp-col-date">Date</th>
                                    <th class="cp-col-tran">Tran. No.</th>
                                    <th class="cp-col-ref">Ref. No.</th>
                                    <th>Description</th>
                                    <th class="cp-col-amt" style="text-align:right;">Debit</th>
                                    <th class="cp-col-amt" style="text-align:right;">Credit</th>
                                    <th class="cp-col-amt" style="text-align:right;">Balance</th>
                                    <th class="cp-col-status" style="text-align:center;">Status</th>
                                </tr>
                            </thead>
                            <tbody id="cpLedgerTbody">
                                <tr><td colspan="8" style="text-align:center; padding:20px; color:var(--cp-muted);">Loading ledger...</td></tr>
                            </tbody>
                            <tfoot id="cpLedgerTfoot"></tfoot>
                        </table>
                    </div>
                </div>
            </div>
        </div>

        <!-- MOBILE BOTTOM NAVIGATION -->
        <div class="cp-bottom-nav">
            <button type="button" class="cp-bnav-btn active" data-pane="home" onclick="window.cpSwitchPane('home')"><i class="fas fa-home"></i><span>Home</span></button>
            <button type="button" class="cp-bnav-btn" data-pane="order" onclick="window.cpSwitchPane('order')"><i class="fas fa-cart-plus"></i><span>Order</span></button>
            <button type="button" class="cp-bnav-btn" data-pane="orders" onclick="window.cpSwitchPane('orders')"><i class="fas fa-clipboard-list"></i><span>Orders</span></button>
            <button type="button" class="cp-bnav-btn" data-pane="rates" onclick="window.cpSwitchPane('rates')"><i class="fas fa-tags"></i><span>Rates</span></button>
            <button type="button" class="cp-bnav-btn" data-pane="ledger" onclick="window.cpSwitchPane('ledger')"><i class="fas fa-book"></i><span>Ledger</span></button>
        </div>

        <!-- CHANGE PASSWORD MODAL -->
        <div id="cpPwdModal" class="no-print" style="display:none; position:fixed; inset:0; background:rgba(15,23,42,0.55); z-index:9999; align-items:center; justify-content:center; padding:16px;">
            <div style="background:#fff; width:100%; max-width:380px; border-radius:10px; box-shadow:0 20px 45px rgba(0,0,0,0.28); overflow:hidden;">
                <div style="background:var(--cp-primary); color:#fff; padding:12px 16px; display:flex; justify-content:space-between; align-items:center;">
                    <span style="font-size:14px; font-weight:700;"><i class="fas fa-key" style="margin-right:6px;"></i> Change Password</span>
                    <button type="button" onclick="window.cpClosePwdModal()" style="background:none; border:none; color:#fff; font-size:18px; cursor:pointer;">&times;</button>
                </div>
                <form onsubmit="window.cpSaveNewPassword(event)" style="padding:16px; display:flex; flex-direction:column; gap:10px;">
                    <div>
                        <label style="display:block; font-size:12px; font-weight:700; color:#334155; margin-bottom:4px;">Current Password</label>
                        <input type="password" id="cpPwdCur" class="cp-input" style="height:38px;" required>
                    </div>
                    <div>
                        <label style="display:block; font-size:12px; font-weight:700; color:#334155; margin-bottom:4px;">New Password (min 4 chars)</label>
                        <input type="password" id="cpPwdNew" class="cp-input" style="height:38px;" required>
                    </div>
                    <div>
                        <label style="display:block; font-size:12px; font-weight:700; color:#334155; margin-bottom:4px;">Confirm New Password</label>
                        <input type="password" id="cpPwdConf" class="cp-input" style="height:38px;" required>
                    </div>
                    <div id="cpPwdMsg" style="display:none; font-size:12px; font-weight:600; padding:7px 9px; border-radius:6px;"></div>
                    <div style="display:flex; justify-content:flex-end; gap:8px; margin-top:4px;">
                        <button type="button" onclick="window.cpClosePwdModal()" style="background:#f1f5f9; border:1px solid #cbd5e1; color:#334155; padding:8px 14px; border-radius:6px; font-size:12.5px; font-weight:700; cursor:pointer;">Cancel</button>
                        <button type="submit" id="cpPwdSaveBtn" style="background:var(--cp-primary); border:none; color:#fff; padding:8px 16px; border-radius:6px; font-size:12.5px; font-weight:700; cursor:pointer;">Save Password</button>
                    </div>
                </form>
            </div>
        </div>

        <div id="cpToastContainer" class="cp-toast-wrap"></div>
    </div>

<script>
(function() {
    var cpItems = [];
    var cpMainCats = [];
    var cpSubCats = [];
    var cpCart = [];
    var cpOrdersCache = [];
    var cpCurCustId = 0;
    var cpPollTimer = null;

    function fmtAmt(v) {
        return parseFloat(v || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    }
    function esc(s) {
        return String(s == null ? '' : s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
    }
    function fmtDate(d) {
        if (!d) return '';
        var p = String(d).split(' ')[0].split('-');
        if (p.length !== 3) return d;
        var m = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
        return p[2] + '-' + (m[parseInt(p[1],10)-1] || p[1]) + '-' + p[0];
    }
    function fmtDateShort(d) {
        if (!d) return '';
        var p = String(d).split(' ')[0].split('-');
        if (p.length !== 3) return d;
        var m = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
        return p[2] + '-' + (m[parseInt(p[1],10)-1] || p[1]) + '-' + p[0].slice(-2);
    }
    function localDateStr(dt) {
        var d = dt || new Date();
        return d.getFullYear() + '-' + String(d.getMonth()+1).padStart(2,'0') + '-' + String(d.getDate()).padStart(2,'0');
    }

    function showApp(cust) {
        cpCurCustId = cust.customer_id || 0;
        document.getElementById('cpLoginView').style.display = 'none';
        document.getElementById('cpAppView').style.display = 'flex';
        document.getElementById('cpHeaderCustName').textContent = cust.customer_name || 'Customer';
        var heroEl = document.getElementById('cpHeroCustTitle');
        if (heroEl) heroEl.textContent = cust.customer_name || 'Customer Dashboard';
        if (cust.company_name) document.getElementById('cpHeaderCompName').textContent = cust.company_name;

        var now = new Date();
        var first = new Date(now.getFullYear(), now.getMonth(), 1);
        document.getElementById('cpLedFrom').value = localDateStr(first);
        document.getElementById('cpLedTo').value = localDateStr(now);

        window.cpLoadItems();
        window.cpLoadOrders();
        window.cpLoadLedger();

        if (cpPollTimer) clearInterval(cpPollTimer);
        cpPollTimer = setInterval(function() {
            window.cpLoadOrders(true);
        }, 20000);
    }

    function showToast(title, body, color) {
        var wrap = document.getElementById('cpToastContainer');
        if (!wrap) return;
        var div = document.createElement('div');
        div.className = 'cp-toast';
        div.style.borderLeftColor = color || '#10b981';
        div.innerHTML = `<i class="fas fa-bell" style="color:${color || '#10b981'}; margin-top:2px;"></i>
            <div style="flex:1;"><strong style="display:block; margin-bottom:2px;">${esc(title)}</strong><span style="color:#cbd5e1; font-size:12px;">${esc(body)}</span></div>`;
        wrap.appendChild(div);
        setTimeout(() => { if (div.parentNode) div.remove(); }, 6000);
    }

    window.cpToggleNotifPanel = function(e) {
        e.stopPropagation();
        var p = document.getElementById('cpNotifPanel');
        if (p) p.classList.toggle('open');
    };

    window.cpMarkAllNotifsRead = function() {
        var badge = document.getElementById('cpBellBadge');
        if (badge) { badge.textContent = '0'; badge.style.display = 'none'; }
        if (cpCurCustId) localStorage.setItem('cp_notif_unread_' + cpCurCustId, '0');
        var p = document.getElementById('cpNotifPanel');
        if (p) p.classList.remove('open');
    };

    document.addEventListener('click', function(e) {
        if (!e.target.closest('.cp-bell-wrap')) {
            var p = document.getElementById('cpNotifPanel');
            if (p) p.classList.remove('open');
        }
    });

    window.cpDoLogin = async function(e) {
        e.preventDefault();
        var u = document.getElementById('cpLoginUser').value.trim();
        var p = document.getElementById('cpLoginPass').value;
        var err = document.getElementById('cpLoginErr');
        var btn = document.getElementById('cpLoginBtn');
        err.style.display = 'none';
        btn.disabled = true;
        btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Logging in...';

        try {
            var res = await fetch('api/customer_portal.php?action=portal_login', {
                method: 'POST',
                credentials: 'same-origin',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ username: u, password: p })
            });
            var data = await res.json();
            if (data.status === 'success' && data.customer) {
                showApp(data.customer);
            } else {
                err.textContent = data.error || 'Login failed.';
                err.style.display = 'block';
            }
        } catch (ex) {
            err.textContent = 'Connection error: ' + ex.message;
            err.style.display = 'block';
        } finally {
            btn.disabled = false;
            btn.innerHTML = '<i class="fas fa-sign-in-alt"></i> Log In to Portal';
        }
    };

    window.cpDoLogout = async function() {
        await fetch('api/customer_portal.php?action=portal_logout', { credentials: 'same-origin' });
        location.reload();
    };

    window.cpSwitchPane = function(pane) {
        document.querySelectorAll('.cp-pane').forEach(p => p.classList.remove('active'));
        document.querySelectorAll('.cp-dtab, .cp-bnav-btn').forEach(b => {
            b.classList.toggle('active', b.dataset.pane === pane);
        });
        var map = { home: 'cpPaneHome', order: 'cpPaneOrder', orders: 'cpPaneOrders', rates: 'cpPaneRates', ledger: 'cpPaneLedger' };
        var target = document.getElementById(map[pane]);
        if (target) target.classList.add('active');
        if (pane === 'orders') window.cpLoadOrders();
        if (pane === 'rates') window.cpRenderRates();
        if (pane === 'ledger') window.cpLoadLedger();
    };

    window.cpLoadItems = async function() {
        try {
            var res = await fetch('api/customer_portal.php?action=portal_items&_t=' + Date.now(), { credentials: 'same-origin' });
            var json = await res.json();
            if (json.status === 'success') {
                cpItems = json.data || [];
                cpMainCats = json.main_categories || [];
                cpSubCats = json.sub_categories || [];
                var mSel = document.getElementById('cpMainCatSel');
                var rSel = document.getElementById('cpRateCatSel');
                var catOpts = '<option value="">All Categories</option>' +
                    cpMainCats.map(c => `<option value="${c.id}">${esc(c.name)}</option>`).join('');
                if (mSel) mSel.innerHTML = '<option value="">All Categories (Pipes / Fittings)</option>' + cpMainCats.map(c => `<option value="${c.id}">${esc(c.name)}</option>`).join('');
                if (rSel) rSel.innerHTML = catOpts;
                window.cpOnMainCatChange();
                window.cpRenderRates();
            }
        } catch (e) {}
    };

    window.cpPrintOrder = function(orderId) {
        var o = cpOrdersCache.find(x => Number(x.id) === Number(orderId));
        if (!o) return;
        var custName = document.getElementById('cpHeaderCustName')?.textContent || 'Customer';
        var compName = document.getElementById('cpHeaderCompName')?.textContent || '';
        var st = o.display_status || o.status;
        var rowsHtml = (o.items || []).map((it, idx) => `<tr>
            <td style="text-align:center;">${idx + 1}</td>
            <td>${esc(it.item_name)}</td>
            <td style="text-align:right;">${it.qty} ${esc(it.unit || '')}</td>
            <td style="text-align:right;">${parseFloat(it.weight_kg || 0).toFixed(2)}</td>
            <td style="text-align:right;">${fmtAmt(it.rate)}</td>
            <td style="text-align:right; font-weight:bold;">${fmtAmt(it.amount)}</td>
        </tr>`).join('');
        var win = window.open('', '_blank', 'width=800,height=650');
        if (!win) { window.print(); return; }
        win.document.write(`<!DOCTYPE html><html><head><meta charset="UTF-8"><title>${esc(o.order_no)}</title>
            <style>
                body{font-family:Segoe UI,Arial,sans-serif;font-size:12px;color:#0f172a;padding:18px;}
                h2{margin:0;color:#134E4A;}
                table{width:100%;border-collapse:collapse;margin-top:12px;}
                th,td{border:1px solid #cbd5e1;padding:6px 8px;}
                th{background:#134E4A;color:#fff;text-align:left;-webkit-print-color-adjust:exact;print-color-adjust:exact;}
            </style></head><body>
            <div style="display:flex;justify-content:space-between;align-items:flex-start;border-bottom:2px solid #134E4A;padding-bottom:10px;">
                <div><h2>${esc(compName)}</h2><div style="color:#475569;margin-top:2px;">Customer Order Slip</div></div>
                <div style="text-align:right;"><strong>${esc(o.order_no)}</strong><br>Date: ${fmtDate(o.order_date)}<br>Status: <b>${esc(st)}</b></div>
            </div>
            <div style="margin-top:10px;"><strong>Customer:</strong> ${esc(custName)}</div>
            ${o.remarks ? `<div style="margin-top:4px;"><strong>Remarks:</strong> ${esc(o.remarks)}</div>` : ''}
            <table>
                <thead><tr><th style="text-align:center;">#</th><th>Item</th><th style="text-align:right;">Qty</th><th style="text-align:right;">Weight (KG)</th><th style="text-align:right;">Rate</th><th style="text-align:right;">Amount</th></tr></thead>
                <tbody>${rowsHtml}</tbody>
                <tfoot><tr style="background:#f1f5f9;font-weight:bold;">
                    <td colspan="2" style="text-align:right;">Totals</td>
                    <td style="text-align:right;">${parseFloat(o.total_qty||0)}</td>
                    <td style="text-align:right;">${parseFloat(o.total_weight||0).toFixed(2)} KG</td>
                    <td></td>
                    <td style="text-align:right;">Rs. ${fmtAmt(o.total_amount)}</td>
                </tr></tfoot>
            </table>
        </body></html>`);
        win.document.close();
        win.focus();
        setTimeout(() => win.print(), 300);
    };

    window.cpToggleCatFilter = function(checked) {
        var wrap = document.getElementById('cpCatSelectWrap');
        if (wrap) wrap.style.display = checked ? 'flex' : 'none';
        if (!checked) {
            var mSel = document.getElementById('cpMainCatSel');
            var sSel = document.getElementById('cpSubCatSel');
            if (mSel) mSel.value = '';
            if (sSel) sSel.value = '';
        }
        window.cpFilterItems(document.getElementById('cpItemSearch')?.value || '');
    };

    window.cpOnMainCatChange = function() {
        var mVal = document.getElementById('cpMainCatSel')?.value || '';
        var sSel = document.getElementById('cpSubCatSel');
        if (sSel) {
            var subs = cpSubCats.filter(s => !mVal || String(s.main_id) === String(mVal));
            sSel.innerHTML = '<option value="">All Sub-Categories</option>' +
                subs.map(s => `<option value="${s.id}">${esc(s.name)}</option>`).join('');
        }
        if (document.getElementById('cpChkCatFilter')?.checked) {
            window.cpFilterItems(document.getElementById('cpItemSearch')?.value || '');
        }
    };

    function smartMatchItem(it, term) {
        if (!term) return true;
        var hay = (String(it.code || '') + ' ' + String(it.name || '')).toLowerCase();
        // Split spaces AND split digit/letter boundaries like "2m" -> ["2", "m"]
        var rawTokens = term.toLowerCase().trim().split(/\s+/);
        var tokens = [];
        rawTokens.forEach(t => {
            var parts = t.match(/[0-9]+|[a-z]+|[^0-9a-z]+/gi) || [t];
            parts.forEach(p => { if (p) tokens.push(p); });
        });
        // Check that all tokens appear in order or anywhere in hay
        return tokens.every(tok => hay.indexOf(tok) !== -1);
    }

    window.cpFilterItems = function(q) {
        var box = document.getElementById('cpItemResults');
        var term = (q || '').trim();
        var useCat = document.getElementById('cpChkCatFilter')?.checked;
        var mVal = useCat ? (document.getElementById('cpMainCatSel')?.value || '') : '';
        var sVal = useCat ? (document.getElementById('cpSubCatSel')?.value || '') : '';

        var matches = cpItems.filter(it => {
            if (mVal && String(it.main_cat_id) !== String(mVal)) return false;
            if (sVal && String(it.sub_id) !== String(sVal)) return false;
            return smartMatchItem(it, term);
        }).slice(0, 40);

        if (!matches.length) {
            box.innerHTML = '<div style="padding:10px; color:#64748b; text-align:center;">No items found</div>';
        } else {
            box.innerHTML = matches.map(it => {
                return `<div class="cp-item-opt" onclick="window.cpAddCartItem(${it.id})">
                    <div>
                        <div style="font-weight:700; color:#0f172a;">${esc(it.name)}</div>
                        <div style="font-size:11.5px; color:#64748b;">${esc(it.code)} | ${esc(it.main_cat_name || '')}${it.sub_cat_name ? ' &rsaquo; ' + esc(it.sub_cat_name) : ''} | Wt: ${parseFloat(it.qty_per_piece||0).toFixed(2)} KG</div>
                    </div>
                    <div style="font-weight:800; color:var(--cp-primary); white-space:nowrap;">Rs. ${fmtAmt(it.rate)}</div>
                </div>`;
            }).join('');
        }
        box.style.display = 'block';
    };

    document.addEventListener('click', function(e) {
        if (!e.target.closest('.cp-item-search-wrap')) {
            var box = document.getElementById('cpItemResults');
            if (box) box.style.display = 'none';
        }
    });

    window.cpAddCartItem = function(itemId) {
        document.getElementById('cpItemResults').style.display = 'none';
        document.getElementById('cpItemSearch').value = '';
        var it = cpItems.find(x => Number(x.id) === Number(itemId));
        if (!it) return;
        var ex = cpCart.find(c => Number(c.item_id) === Number(itemId));
        if (ex) {
            ex.qty += 1;
        } else {
            cpCart.push({
                item_id: it.id,
                code: it.code,
                name: it.name,
                unit: it.unit || 'Pcs',
                qty: 1,
                qty_per_piece: parseFloat(it.qty_per_piece || 0),
                rate: parseFloat(it.rate || 0)
            });
        }
        renderCart();
    };

    window.cpUpdateCartQty = function(idx, val) {
        var q = parseFloat(val || 0);
        if (isNaN(q) || q < 0) q = 0;
        if (cpCart[idx]) cpCart[idx].qty = q;
        renderCart(true);
    };

    window.cpRemoveCartItem = function(idx) {
        cpCart.splice(idx, 1);
        renderCart();
    };

    function renderCart(keepFocus) {
        var list = document.getElementById('cpCartList');
        if (!cpCart.length) {
            list.innerHTML = '<div style="text-align:center; padding:24px; color:var(--cp-muted); border:1px dashed var(--cp-border); border-radius:8px;">Search and tap any item above to add it to your order.</div>';
            document.getElementById('cpCartTotQty').textContent = '0';
            document.getElementById('cpCartTotWeight').textContent = '0.00 KG';
            document.getElementById('cpCartTotAmt').textContent = 'Rs. 0.00';
            return;
        }
        var totQ = 0, totW = 0, totA = 0;
        if (!keepFocus) {
            list.innerHTML = cpCart.map((c, idx) => {
                var wt = c.qty * c.qty_per_piece;
                var amt = c.qty * c.rate;
                totQ += c.qty; totW += wt; totA += amt;
                return `<div class="cp-cart-card" style="padding:8px 10px; margin-bottom:7px;">
                    <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; margin-bottom:6px;">
                        <div style="min-width:0; font-weight:600; font-size:11.5px; color:#0f172a; line-height:1.25;">${esc(c.name)}</div>
                        <button type="button" onclick="window.cpRemoveCartItem(${idx})" style="background:#fee2e2; color:#dc2626; border:none; border-radius:4px; padding:3px 7px; font-size:11px; cursor:pointer; flex-shrink:0;"><i class="fas fa-trash"></i></button>
                    </div>
                    <div class="cp-cart-fields" style="display:grid; grid-template-columns:0.85fr 0.95fr 0.95fr 1.25fr; gap:5px; align-items:end;">
                        <div>
                            <label style="display:block; font-size:10px; font-weight:700; color:var(--cp-primary); margin-bottom:2px;">Qty</label>
                            <input type="number" min="0" step="any" class="cp-qty-input" style="width:100%; height:30px; font-size:12.5px; padding:0 4px;" value="${c.qty}" oninput="window.cpUpdateCartQty(${idx}, this.value)">
                        </div>
                        <div>
                            <label style="display:block; font-size:10px; font-weight:600; color:#64748b; margin-bottom:2px;">Weight</label>
                            <input type="text" id="cpWt_${idx}" value="${wt.toFixed(2)}" readonly style="width:100%; height:30px; text-align:right; padding:0 5px; font-size:11.5px; border:1px solid #cbd5e1; border-radius:5px; background:#f1f5f9; color:#334155; font-weight:600;">
                        </div>
                        <div>
                            <label style="display:block; font-size:10px; font-weight:600; color:#64748b; margin-bottom:2px;">Rate</label>
                            <input type="text" value="${fmtAmt(c.rate)}" readonly style="width:100%; height:30px; text-align:right; padding:0 5px; font-size:11.5px; border:1px solid #cbd5e1; border-radius:5px; background:#f1f5f9; color:#334155; font-weight:600;">
                        </div>
                        <div>
                            <label style="display:block; font-size:10px; font-weight:600; color:#64748b; margin-bottom:2px;">Amount</label>
                            <input type="text" id="cpAmt_${idx}" value="${fmtAmt(amt)}" readonly style="width:100%; height:30px; text-align:right; padding:0 5px; font-size:11.5px; border:1px solid #cbd5e1; border-radius:5px; background:#f1f5f9; color:var(--cp-primary); font-weight:800;">
                        </div>
                    </div>
                </div>`;
            }).join('');
        } else {
            cpCart.forEach((c, idx) => {
                var wt = c.qty * c.qty_per_piece;
                var amt = c.qty * c.rate;
                totQ += c.qty; totW += wt; totA += amt;
                var wEl = document.getElementById('cpWt_' + idx);
                var aEl = document.getElementById('cpAmt_' + idx);
                if (wEl) wEl.value = wt.toFixed(2);
                if (aEl) aEl.value = fmtAmt(amt);
            });
        }
        document.getElementById('cpCartTotQty').textContent = totQ.toLocaleString('en-US', { maximumFractionDigits: 2 });
        document.getElementById('cpCartTotWeight').textContent = totW.toFixed(2) + ' KG';
        document.getElementById('cpCartTotAmt').textContent = 'Rs. ' + fmtAmt(totA);
    }

    window.cpSubmitOrder = async function() {
        var valid = cpCart.filter(c => c.qty > 0).map(c => ({ item_id: c.item_id, qty: c.qty }));
        if (!valid.length) {
            alert('Please add items with quantity greater than 0.');
            return;
        }
        var btn = document.getElementById('cpSubmitOrderBtn');
        btn.disabled = true;
        btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Submitting...';
        try {
            var res = await fetch('api/customer_portal.php?action=portal_place_order', {
                method: 'POST',
                credentials: 'same-origin',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    items: valid,
                    remarks: document.getElementById('cpOrderRemarks').value.trim()
                })
            });
            var data = await res.json();
            if (data.status === 'success') {
                cpCart = [];
                document.getElementById('cpOrderRemarks').value = '';
                renderCart();
                alert('Order ' + data.order_no + ' placed successfully! Status: Pending');
                window.cpSwitchPane('orders');
            } else {
                alert('Error: ' + (data.error || 'Could not place order'));
            }
        } catch (e) {
            alert('Error: ' + e.message);
        } finally {
            btn.disabled = false;
            btn.innerHTML = '<i class="fas fa-paper-plane"></i> Submit Order';
        }
    };

    function statusBadge(st) {
        if (st === 'Pending') return '<span class="cp-badge cp-b-pending">Pending</span>';
        if (st === 'In Progress') return '<span class="cp-badge cp-b-progress">In Progress</span>';
        if (st === 'Delivered') return '<span class="cp-badge cp-b-delivered">Delivered</span>';
        if (st === 'Completed') return '<span class="cp-badge cp-b-completed">Completed</span>';
        return '<span class="cp-badge cp-b-rejected">' + esc(st) + '</span>';
    }

    window.cpLoadOrders = async function(isSilent) {
        try {
            var res = await fetch('api/customer_portal.php?action=portal_my_orders&_t=' + Date.now(), { credentials: 'same-origin' });
            var json = await res.json();
            if (json.status !== 'success') return;
            var orders = json.data || [];
            cpOrdersCache = orders;

            // Detect status transitions for live notifications
            var storageKey = 'cp_last_statuses_' + (cpCurCustId || 0);
            var prevMap = {};
            try { prevMap = JSON.parse(localStorage.getItem(storageKey) || '{}'); } catch (e) {}
            var isFirstLoad = Object.keys(prevMap).length === 0;
            var newMap = {};
            var unreadCount = parseInt(localStorage.getItem('cp_notif_unread_' + (cpCurCustId || 0)) || '0', 10) || 0;

            orders.forEach(o => {
                var st = o.display_status || o.status;
                newMap[o.id] = st;
                if (!isFirstLoad && prevMap[o.id] && prevMap[o.id] !== st) {
                    unreadCount++;
                    var col = st === 'Delivered' || st === 'Completed' ? '#10b981' : (st === 'In Progress' ? '#3b82f6' : '#ef4444');
                    showToast('Order ' + o.order_no + ' Updated', 'Status changed to: ' + st, col);
                }
            });
            localStorage.setItem(storageKey, JSON.stringify(newMap));
            localStorage.setItem('cp_notif_unread_' + (cpCurCustId || 0), String(unreadCount));

            var badge = document.getElementById('cpBellBadge');
            if (badge) {
                badge.textContent = String(unreadCount);
                badge.style.display = unreadCount > 0 ? 'inline-flex' : 'none';
            }

            // Build Notification Feed items
            var notifHtml = !orders.length
                ? '<div style="color:#64748b;">No order notifications yet.</div>'
                : orders.slice(0, 6).map(o => {
                    var st = o.display_status || o.status;
                    var msg = st === 'Pending' ? 'Order placed — waiting for approval'
                        : (st === 'In Progress' ? 'Approved & currently in process'
                        : (st === 'Delivered' ? 'Dispatched / Invoice generated'
                        : (st === 'Completed' ? 'Order completed' : 'Order rejected')));
                    var dotCol = st === 'Delivered' || st === 'Completed' ? '#16a34a' : (st === 'In Progress' ? '#2563eb' : (st === 'Pending' ? '#d97706' : '#dc2626'));
                    return `<div style="padding:7px 0; border-bottom:1px dashed #e2e8f0; display:flex; gap:8px; align-items:flex-start;">
                        <span style="width:8px; height:8px; border-radius:50%; background:${dotCol}; margin-top:5px; flex-shrink:0;"></span>
                        <div>
                            <div><strong style="color:#0f172a;">${esc(o.order_no)}</strong> &bull; <span style="color:${dotCol}; font-weight:700;">${esc(st)}</span></div>
                            <div style="font-size:11.5px; color:#64748b;">${msg}</div>
                        </div>
                    </div>`;
                }).join('');

            var panelList = document.getElementById('cpNotifPanelList');
            var homeFeed = document.getElementById('cpHomeNotifFeed');
            if (panelList) panelList.innerHTML = notifHtml;
            if (homeFeed) homeFeed.innerHTML = notifHtml;

            var pCnt = 0, iCnt = 0, dCnt = 0;
            orders.forEach(o => {
                var s = o.display_status || o.status;
                if (s === 'Pending') pCnt++;
                else if (s === 'In Progress') iCnt++;
                else if (s === 'Delivered' || s === 'Completed') dCnt++;
            });
            document.getElementById('cpKpiPending').textContent = pCnt;
            document.getElementById('cpKpiProgress').textContent = iCnt;
            document.getElementById('cpKpiDelivered').textContent = dCnt;

            var renderTracker = (o, st) => {
                if (st === 'Rejected') {
                    return `<div style="background:#fef2f2; border:1px solid #fecaca; color:#b91c1c; border-radius:6px; padding:8px 10px; margin:8px 0; font-size:12px; font-weight:600;">
                        <i class="fas fa-times-circle"></i> Order Rejected${o.rejected_reason ? ': ' + esc(o.rejected_reason) : ''}
                    </div>`;
                }
                var stageIdx = 0;
                if (st === 'In Progress') stageIdx = 1;
                else if (st === 'Delivered') stageIdx = 2;
                else if (st === 'Completed') stageIdx = 3;

                var fillPct = stageIdx === 0 ? '0%' : (stageIdx === 1 ? '33%' : (stageIdx === 2 ? '66%' : '100%'));
                var steps = [
                    { icon: 'fa-clipboard-check', lbl: 'Pending',     sub: fmtDate(o.order_date) },
                    { icon: 'fa-cogs',            lbl: 'In Progress', sub: o.approved_at ? fmtDate(o.approved_at) : 'Approval' },
                    { icon: 'fa-truck',           lbl: 'Delivered',   sub: o.delivered_at ? fmtDate(o.delivered_at) : 'Dispatch' },
                    { icon: 'fa-check-double',    lbl: 'Completed',   sub: st === 'Completed' ? 'Done' : '24h after Del.' }
                ];
                return `<div class="cp-tracker">
                    <div class="cp-tracker-line"><div class="cp-tracker-line-fill" style="width:${fillPct};"></div></div>
                    ${steps.map((sp, i) => {
                        var cls = i < stageIdx ? 'done' : (i === stageIdx ? 'current' : '');
                        return `<div class="cp-step ${cls}">
                            <div class="cp-step-dot"><i class="fas ${sp.icon}"></i></div>
                            <div class="cp-step-lbl">${sp.lbl}</div>
                            <div class="cp-step-sub">${esc(sp.sub)}</div>
                        </div>`;
                    }).join('')}
                </div>`;
            };

            var renderOrderCards = (arr) => {
                if (!arr.length) return '<div style="text-align:center; padding:20px; color:#64748b;">No orders placed yet.</div>';
                return arr.map(o => {
                    var st = o.display_status || o.status;
                    var itemsHtml = (o.items || []).map(it => `<div style="display:flex; justify-content:space-between; font-size:12px; padding:4px 0; border-bottom:1px dashed #e2e8f0;">
                        <span>${esc(it.item_name)} (${it.qty} ${esc(it.unit||'')} | ${parseFloat(it.weight_kg||0).toFixed(2)} KG)</span>
                        <strong>Rs. ${fmtAmt(it.amount)}</strong>
                    </div>`).join('');
                    return `<div class="cp-cart-card" style="background:#ffffff; border:1px solid #cbd5e1; padding:14px;">
                        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:6px; margin-bottom:4px;">
                            <div>
                                <strong style="font-size:15px; color:var(--cp-primary);">${esc(o.order_no)}</strong>
                                <span style="font-size:12px; color:#64748b; margin-left:6px;">${fmtDate(o.order_date)}</span>
                            </div>
                            <div style="display:flex; align-items:center; gap:6px;">
                                ${statusBadge(st)}
                                <button type="button" onclick="window.cpPrintOrder(${o.id})" style="background:#f1f5f9; color:#334155; border:1px solid #cbd5e1; border-radius:5px; padding:3px 8px; font-size:11px; font-weight:600; cursor:pointer;" title="Print Order Slip">
                                    <i class="fas fa-print"></i> Print
                                </button>
                            </div>
                        </div>
                        ${renderTracker(o, st)}
                        <div style="font-size:12.5px; color:#334155; background:#f8fafc; border:1px solid #e2e8f0; border-radius:6px; padding:7px 10px; margin-bottom:8px; display:flex; justify-content:space-between; flex-wrap:wrap; gap:8px;">
                            <span>Qty: <strong>${parseFloat(o.total_qty||0)}</strong> &nbsp;|&nbsp; Weight: <strong>${parseFloat(o.total_weight||0).toFixed(2)} KG</strong></span>
                            <span>Total: <strong style="color:var(--cp-primary);">Rs. ${fmtAmt(o.total_amount)}</strong></span>
                        </div>
                        <details style="font-size:12px; color:#475569;">
                            <summary style="cursor:pointer; font-weight:600; color:var(--cp-primary);">View Items (${(o.items||[]).length})</summary>
                            <div style="margin-top:6px;">${itemsHtml}</div>
                        </details>
                    </div>`;
                }).join('');
            };

            document.getElementById('cpOrdersList').innerHTML = renderOrderCards(orders);
            document.getElementById('cpHomeRecentOrders').innerHTML = renderOrderCards(orders.slice(0, 3));
        } catch (e) {}
    };

    window.cpPrintOrder = function(orderId) {
        var o = cpOrdersCache.find(x => Number(x.id) === Number(orderId));
        if (!o) return;
        var custName = document.getElementById('cpHeaderCustName')?.textContent || 'Customer';
        var compName = document.getElementById('cpHeaderCompName')?.textContent || '';
        var st = o.display_status || o.status;
        var rowsHtml = (o.items || []).map((it, idx) => `<tr>
            <td style="text-align:center;">${idx + 1}</td>
            <td>${esc(it.item_name)}</td>
            <td style="text-align:right;">${it.qty} ${esc(it.unit || '')}</td>
            <td style="text-align:right;">${parseFloat(it.weight_kg || 0).toFixed(2)}</td>
            <td style="text-align:right;">${fmtAmt(it.rate)}</td>
            <td style="text-align:right; font-weight:bold;">${fmtAmt(it.amount)}</td>
        </tr>`).join('');
        var win = window.open('', '_blank', 'width=800,height=650');
        if (!win) { window.print(); return; }
        win.document.write(`<!DOCTYPE html><html><head><meta charset="UTF-8"><title>${esc(o.order_no)}</title>
            <style>
                body{font-family:Segoe UI,Arial,sans-serif;font-size:12px;color:#0f172a;padding:18px;}
                h2{margin:0;color:#134E4A;}
                table{width:100%;border-collapse:collapse;margin-top:12px;}
                th,td{border:1px solid #cbd5e1;padding:6px 8px;}
                th{background:#134E4A;color:#fff;text-align:left;-webkit-print-color-adjust:exact;print-color-adjust:exact;}
            </style></head><body>
            <div style="display:flex;justify-content:space-between;align-items:flex-start;border-bottom:2px solid #134E4A;padding-bottom:10px;">
                <div><h2>${esc(compName)}</h2><div style="color:#475569;margin-top:2px;">Customer Order Slip</div></div>
                <div style="text-align:right;"><strong>${esc(o.order_no)}</strong><br>Date: ${fmtDate(o.order_date)}<br>Status: <b>${esc(st)}</b></div>
            </div>
            <div style="margin-top:10px;"><strong>Customer:</strong> ${esc(custName)}</div>
            ${o.remarks ? `<div style="margin-top:4px;"><strong>Remarks:</strong> ${esc(o.remarks)}</div>` : ''}
            <table>
                <thead><tr><th style="text-align:center;">#</th><th>Item</th><th style="text-align:right;">Qty</th><th style="text-align:right;">Weight (KG)</th><th style="text-align:right;">Rate</th><th style="text-align:right;">Amount</th></tr></thead>
                <tbody>${rowsHtml}</tbody>
                <tfoot><tr style="background:#f1f5f9;font-weight:bold;">
                    <td colspan="2" style="text-align:right;">Totals</td>
                    <td style="text-align:right;">${parseFloat(o.total_qty||0)}</td>
                    <td style="text-align:right;">${parseFloat(o.total_weight||0).toFixed(2)} KG</td>
                    <td></td>
                    <td style="text-align:right;">Rs. ${fmtAmt(o.total_amount)}</td>
                </tr></tfoot>
            </table>
        </body></html>`);
        win.document.close();
        win.focus();
        setTimeout(() => win.print(), 300);
    };

    window.cpToggleLedgerPeriod = function(checked) {
        var f = document.getElementById('cpLedFrom');
        var t = document.getElementById('cpLedTo');
        if (f) f.disabled = !checked;
        if (t) t.disabled = !checked;
        window.cpLoadLedger();
    };

    window.cpLoadLedger = async function() {
        var usePeriod = document.getElementById('cpLedChkPeriod')?.checked;
        var f = usePeriod ? (document.getElementById('cpLedFrom').value || '') : '';
        var t = usePeriod ? (document.getElementById('cpLedTo').value || '') : '';
        var tbody = document.getElementById('cpLedgerTbody');
        tbody.innerHTML = '<tr><td colspan="8" style="text-align:center; padding:18px; color:#64748b;">Loading...</td></tr>';
        try {
            var res = await fetch(`api/customer_portal.php?action=portal_my_ledger&from_date=${encodeURIComponent(f)}&to_date=${encodeURIComponent(t)}&_t=${Date.now()}`, { credentials: 'same-origin' });
            var json = await res.json();
            if (json.status !== 'success') return;

            document.getElementById('cpLedOpen').textContent = 'Rs. ' + fmtAmt(json.opening_balance);
            document.getElementById('cpLedDeb').textContent = 'Rs. ' + fmtAmt(json.total_debit);
            document.getElementById('cpLedCred').textContent = 'Rs. ' + fmtAmt(json.total_credit);
            document.getElementById('cpLedClose').textContent = 'Rs. ' + fmtAmt(json.closing_balance) + ' ' + (json.closing_status || '');
            document.getElementById('cpKpiBalance').textContent = 'Rs. ' + fmtAmt(json.closing_balance);

            var rows = json.rows || [];
            var homeTx = document.getElementById('cpHomeRecentTx');
            if (homeTx) {
                var recent = rows.slice(-4).reverse();
                homeTx.innerHTML = !recent.length
                    ? '<div style="color:#64748b;">No recent transactions.</div>'
                    : recent.map(r => {
                        var isCr = parseFloat(r.credit || 0) > 0;
                        var amt = isCr ? parseFloat(r.credit) : parseFloat(r.debit || 0);
                        return `<div style="padding:6px 0; border-bottom:1px dashed #e2e8f0; display:flex; justify-content:space-between; gap:8px;">
                            <div>
                                <strong style="color:#0f172a;">${esc(r.ref_no)}</strong> <span style="color:#64748b;">(${fmtDate(r.tx_date)})</span>
                                <div style="font-size:11px; color:#64748b;">${esc(r.description)}</div>
                            </div>
                            <strong style="color:${isCr ? '#15803d' : '#dc2626'}; white-space:nowrap;">${isCr ? '+' : ''}Rs. ${fmtAmt(amt)}</strong>
                        </div>`;
                    }).join('');
            }
            if (!rows.length) {
                tbody.innerHTML = '<tr><td colspan="8" style="text-align:center; padding:18px; color:#64748b;">No transactions in this period.</td></tr>';
                var tfootEmpty = document.getElementById('cpLedgerTfoot');
                if (tfootEmpty) tfootEmpty.innerHTML = '';
                return;
            }
            tbody.innerHTML = rows.map(r => {
                var stColor = r.status === 'Credit' ? '#15803d' : '#dc2626';
                var drTag = r.status === 'Credit' ? 'Cr' : 'Dr';
                return `<tr>
                    <td class="cp-col-date" style="white-space:nowrap;"><span class="cp-date-full">${fmtDate(r.tx_date)}</span><span class="cp-date-short">${fmtDateShort(r.tx_date)}</span></td>
                    <td class="cp-col-tran" style="font-family:monospace; font-weight:700; white-space:nowrap;">${esc(r.ref_no)}</td>
                    <td class="cp-col-ref" style="white-space:nowrap;">${esc(r.reference || '')}</td>
                    <td>${esc(r.description)}</td>
                    <td class="cp-col-amt" style="text-align:right;">${parseFloat(r.debit||0) > 0 ? fmtAmt(r.debit) : ''}</td>
                    <td class="cp-col-amt" style="text-align:right; color:#15803d;">${parseFloat(r.credit||0) > 0 ? fmtAmt(r.credit) : ''}</td>
                    <td class="cp-col-amt" style="text-align:right; font-weight:700;">${fmtAmt(r.balance)}<span class="cp-mob-dr" style="color:${stColor};">${drTag}</span></td>
                    <td class="cp-col-status" style="text-align:center; font-weight:700; color:${stColor};">${esc(r.status || 'Debit')}</td>
                </tr>`;
            }).join('');
            var tfoot = document.getElementById('cpLedgerTfoot');
            if (tfoot) {
                var clDr = json.closing_status === 'Credit' ? 'Cr' : 'Dr';
                var clCol = json.closing_status === 'Credit' ? '#15803d' : '#dc2626';
                tfoot.innerHTML = `<tr>
                    <td class="cp-col-date"></td>
                    <td class="cp-col-tran"></td>
                    <td class="cp-col-ref"></td>
                    <td style="text-align:right;">Totals</td>
                    <td class="cp-col-amt" style="text-align:right;">${fmtAmt(json.total_debit)}</td>
                    <td class="cp-col-amt" style="text-align:right; color:#15803d;">${fmtAmt(json.total_credit)}</td>
                    <td class="cp-col-amt" style="text-align:right;">${fmtAmt(json.closing_balance)}<span class="cp-mob-dr" style="color:${clCol};">${clDr}</span></td>
                    <td class="cp-col-status" style="text-align:center; color:${clCol};">${esc(json.closing_status || 'Debit')}</td>
                </tr>`;
            }
        } catch (e) {}
    };

    window.cpPrintOrder = function(orderId) {
        var o = cpOrdersCache.find(x => Number(x.id) === Number(orderId));
        if (!o) return;
        var custName = document.getElementById('cpHeaderCustName')?.textContent || 'Customer';
        var compName = document.getElementById('cpHeaderCompName')?.textContent || '';
        var st = o.display_status || o.status;
        var rowsHtml = (o.items || []).map((it, idx) => `<tr>
            <td style="text-align:center;">${idx + 1}</td>
            <td>${esc(it.item_name)}</td>
            <td style="text-align:right;">${it.qty} ${esc(it.unit || '')}</td>
            <td style="text-align:right;">${parseFloat(it.weight_kg || 0).toFixed(2)}</td>
            <td style="text-align:right;">${fmtAmt(it.rate)}</td>
            <td style="text-align:right; font-weight:bold;">${fmtAmt(it.amount)}</td>
        </tr>`).join('');
        var win = window.open('', '_blank', 'width=800,height=650');
        if (!win) { window.print(); return; }
        win.document.write(`<!DOCTYPE html><html><head><meta charset="UTF-8"><title>${esc(o.order_no)}</title>
            <style>
                body{font-family:Segoe UI,Arial,sans-serif;font-size:12px;color:#0f172a;padding:18px;}
                h2{margin:0;color:#134E4A;}
                table{width:100%;border-collapse:collapse;margin-top:12px;}
                th,td{border:1px solid #cbd5e1;padding:6px 8px;}
                th{background:#134E4A;color:#fff;text-align:left;-webkit-print-color-adjust:exact;print-color-adjust:exact;}
            </style></head><body>
            <div style="display:flex;justify-content:space-between;align-items:flex-start;border-bottom:2px solid #134E4A;padding-bottom:10px;">
                <div><h2>${esc(compName)}</h2><div style="color:#475569;margin-top:2px;">Customer Order Slip</div></div>
                <div style="text-align:right;"><strong>${esc(o.order_no)}</strong><br>Date: ${fmtDate(o.order_date)}<br>Status: <b>${esc(st)}</b></div>
            </div>
            <div style="margin-top:10px;"><strong>Customer:</strong> ${esc(custName)}</div>
            ${o.remarks ? `<div style="margin-top:4px;"><strong>Remarks:</strong> ${esc(o.remarks)}</div>` : ''}
            <table>
                <thead><tr><th style="text-align:center;">#</th><th>Item</th><th style="text-align:right;">Qty</th><th style="text-align:right;">Weight (KG)</th><th style="text-align:right;">Rate</th><th style="text-align:right;">Amount</th></tr></thead>
                <tbody>${rowsHtml}</tbody>
                <tfoot><tr style="background:#f1f5f9;font-weight:bold;">
                    <td colspan="2" style="text-align:right;">Totals</td>
                    <td style="text-align:right;">${parseFloat(o.total_qty||0)}</td>
                    <td style="text-align:right;">${parseFloat(o.total_weight||0).toFixed(2)} KG</td>
                    <td></td>
                    <td style="text-align:right;">Rs. ${fmtAmt(o.total_amount)}</td>
                </tr></tfoot>
            </table>
        </body></html>`);
        win.document.close();
        win.focus();
        setTimeout(() => win.print(), 300);
    };

    window.cpRenderRates = function() {
        var tbody = document.getElementById('cpRatesTbody');
        if (!tbody) return;
        var q = (document.getElementById('cpRateSearch')?.value || '').trim();
        var cat = document.getElementById('cpRateCatSel')?.value || '';
        var list = cpItems.filter(it => {
            if (cat && String(it.main_cat_id) !== String(cat)) return false;
            return smartMatchItem(it, q);
        });
        if (!list.length) {
            tbody.innerHTML = '<tr><td colspan="4" style="text-align:center; padding:18px; color:#64748b;">No items found.</td></tr>';
            return;
        }
        tbody.innerHTML = list.map(it => `<tr>
            <td style="font-weight:600;">${esc(it.name)}</td>
            <td style="text-align:center; color:#64748b;">${esc(it.unit || 'Pcs')}</td>
            <td style="text-align:right; color:#475569;">${parseFloat(it.qty_per_piece || 0).toFixed(2)}</td>
            <td style="text-align:right; font-weight:800; color:var(--cp-primary); white-space:nowrap;">Rs. ${fmtAmt(it.rate)}</td>
        </tr>`).join('');
    };

    window.cpOpenPwdModal = function() {
        document.getElementById('cpPwdCur').value = '';
        document.getElementById('cpPwdNew').value = '';
        document.getElementById('cpPwdConf').value = '';
        var msg = document.getElementById('cpPwdMsg');
        if (msg) msg.style.display = 'none';
        document.getElementById('cpPwdModal').style.display = 'flex';
    };

    window.cpClosePwdModal = function() {
        document.getElementById('cpPwdModal').style.display = 'none';
    };

    window.cpSaveNewPassword = async function(e) {
        e.preventDefault();
        var cur = document.getElementById('cpPwdCur').value;
        var nw = document.getElementById('cpPwdNew').value;
        var cf = document.getElementById('cpPwdConf').value;
        var msg = document.getElementById('cpPwdMsg');
        var btn = document.getElementById('cpPwdSaveBtn');
        var showMsg = (ok, txt) => {
            msg.style.display = 'block';
            msg.style.background = ok ? '#f0fdf4' : '#fef2f2';
            msg.style.color = ok ? '#15803d' : '#dc2626';
            msg.style.border = ok ? '1px solid #bbf7d0' : '1px solid #fecaca';
            msg.textContent = txt;
        };
        if (nw.length < 4) { showMsg(false, 'New password must be at least 4 characters.'); return; }
        if (nw !== cf) { showMsg(false, 'New password and confirmation do not match.'); return; }
        btn.disabled = true;
        btn.textContent = 'Saving...';
        try {
            var res = await fetch('api/customer_portal.php?action=portal_change_password', {
                method: 'POST',
                credentials: 'same-origin',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ current_password: cur, new_password: nw })
            });
            var json = await res.json();
            if (json.status === 'success') {
                showMsg(true, 'Password changed successfully!');
                setTimeout(() => window.cpClosePwdModal(), 1200);
            } else {
                showMsg(false, json.error || 'Failed to change password.');
            }
        } catch (err) {
            showMsg(false, 'Error: ' + err.message);
        } finally {
            btn.disabled = false;
            btn.textContent = 'Save Password';
        }
    };

    // PWA Service Worker & Install Prompt ("Add to Home Screen")
    var deferredInstallPrompt = null;
    if ('serviceWorker' in navigator) {
        navigator.serviceWorker.register('cportal_sw.js').catch(() => {});
    }
    window.addEventListener('beforeinstallprompt', function(e) {
        e.preventDefault();
        deferredInstallPrompt = e;
        var ib = document.getElementById('cpInstallBtn');
        if (ib) ib.style.display = 'inline-flex';
    });
    window.cpInstallApp = async function() {
        if (!deferredInstallPrompt) return;
        deferredInstallPrompt.prompt();
        await deferredInstallPrompt.userChoice;
        deferredInstallPrompt = null;
        var ib = document.getElementById('cpInstallBtn');
        if (ib) ib.style.display = 'none';
    };

    // Check existing session on load
    fetch('api/customer_portal.php?action=portal_check&_t=' + Date.now(), { credentials: 'same-origin' })
        .then(r => r.json())
        .then(d => {
            if (d.status === 'logged_in' && d.customer) {
                showApp(d.customer);
            }
        })
        .catch(() => {});
})();
</script>
</body>
</html>

<?php
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, OPTIONS, PUT, DELETE');
header('Access-Control-Allow-Headers: Content-Type, Authorization, X-Requested-With');
if (isset($_SERVER['REQUEST_METHOD']) && $_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit;
}
header('Content-Type: application/json');
require_once 'db_config.php';

// MIGRATION: Ensure Settings table exists
try {
    $pdo->exec("CREATE TABLE IF NOT EXISTS settings (
        id INT AUTO_INCREMENT PRIMARY KEY,
        company_id INT NOT NULL,
        setting_key VARCHAR(100) NOT NULL,
        setting_value TEXT,
        UNIQUE KEY `unique_setting_per_company` (company_id, setting_key)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;");
} catch (Exception $e) {}

$action = $_GET['action'] ?? '';
$company_id = intval($_GET['company_id'] ?? ($_POST['company_id'] ?? 1));

switch ($action) {
    case 'get_all_settings':
        $targetCompanyId = intval($_GET['company_id'] ?? $company_id);
        if ($targetCompanyId <= 0) $targetCompanyId = 1;

        // Fetch global (company_id = 0) and company-specific settings in ONE combined query
        // Company-specific value takes priority if exists
        $stmt = $pdo->prepare("
            SELECT setting_key, setting_value, company_id 
            FROM settings 
            WHERE company_id IN (0, ?) 
            ORDER BY (company_id = ?) ASC, id ASC
        ");
        $stmt->execute([$targetCompanyId, $targetCompanyId]);
        $rows = $stmt->fetchAll(PDO::FETCH_ASSOC);

        $fetched = [];
        foreach ($rows as $r) {
            $fetched[$r['setting_key']] = $r['setting_value'];
        }

        $defaults = [
            'login_user_dropdown' => '1',
            'login_show_username' => '1',
            'login_show_company' => '1',
            'login_show_financial_year' => '1',
            'login_single_session_lock' => '1',
            'security_404_active' => '1',
            'security_404_code' => 'open',
            'security_404_timeout' => '3',
            'security_404_target_erp' => '1',
            'security_404_target_digital_invoice' => '1',
            'security_404_target_pos' => '1',
            'hidden_reveal_code' => 'unlock',
            'backup_override_code' => '',
            'default_sale_invoice' => 'non_tax',
            'default_purchase_invoice' => 'non_tax',
            'balance_sheet_tax_mode' => 'non_tax',
            'default_min_mode' => 'job',
            'negative_stock_policy' => 'allow',
            'inventory_closing_policy' => 'continuous',
            'sale_invoice_show_category_headers' => '1',
            'sale_invoice_show_category_subtotals' => '1',
            'module_fbr_enabled' => '0',
            'module_pos_enabled' => '0',
            'module_customer_portal_enabled' => '1',
            'pos_allow_add_branch' => '1',
            'pos_allow_fbr_integration' => '1',
            'fbr_allow_integration_settings' => '1',
            'custom_label_main_region' => 'Main Region',
            'custom_label_sub_region' => 'Sub Region',
            'custom_label_list_region' => 'List',
            'lock_transactions_before_date' => '',
            'allow_admin_bypass_lock' => '0',
            'form_modern_frame_all' => '1',
            'form_window_sizes' => '{}'
        ];

        $merged = array_merge($defaults, $fetched);

        echo json_encode([
            'status' => 'success',
            'company_id' => $targetCompanyId,
            'settings' => $merged
        ]);
        break;

    case 'save_all_settings':
        $data = json_decode(file_get_contents('php://input'), true) ?: [];
        $targetCompanyId = intval($data['company_id'] ?? $company_id);
        if ($targetCompanyId <= 0) $targetCompanyId = 1;

        $globalKeys = [
            'security_404_active',
            'security_404_code',
            'security_404_timeout',
            'backup_override_code',
            'hidden_reveal_code',
            'security_404_target_erp',
            'security_404_target_digital_invoice',
            'security_404_target_pos',
            'login_user_dropdown',
            'login_show_username',
            'login_show_company',
            'login_show_financial_year',
            'form_modern_frame_all',
            'form_window_sizes'
        ];

        $syncToGlobalKeys = [
            'pos_allow_add_branch',
            'pos_allow_fbr_integration',
            'fbr_allow_integration_settings',
            'module_fbr_enabled',
            'module_pos_enabled',
            'module_customer_portal_enabled'
        ];

        $settingsToSave = $data['settings'] ?? [];
        if (!is_array($settingsToSave)) $settingsToSave = [];

        try {
            $pdo->beginTransaction();

            $stmtDelGlobal = $pdo->prepare("DELETE FROM settings WHERE company_id = 0 AND setting_key = ?");
            $stmtInsGlobal = $pdo->prepare("INSERT INTO settings (company_id, setting_key, setting_value) VALUES (0, ?, ?)");

            $stmtDelCo = $pdo->prepare("DELETE FROM settings WHERE company_id = ? AND setting_key = ?");
            $stmtInsCo = $pdo->prepare("INSERT INTO settings (company_id, setting_key, setting_value) VALUES (?, ?, ?)");

            foreach ($settingsToSave as $k => $v) {
                $val = strval($v ?? '');

                if (in_array($k, $globalKeys)) {
                    // Global setting (company_id = 0)
                    $stmtDelGlobal->execute([$k]);
                    $stmtInsGlobal->execute([$k, $val]);

                    // Also save for company if login setting
                    if (strpos($k, 'login_') === 0 && $targetCompanyId > 0) {
                        $stmtDelCo->execute([$targetCompanyId, $k]);
                        $stmtInsCo->execute([$targetCompanyId, $k, $val]);
                    }
                } else {
                    // Company-specific setting
                    $stmtDelCo->execute([$targetCompanyId, $k]);
                    $stmtInsCo->execute([$targetCompanyId, $k, $val]);

                    if (in_array($k, $syncToGlobalKeys)) {
                        $stmtDelGlobal->execute([$k]);
                        $stmtInsGlobal->execute([$k, $val]);
                    }
                }
            }

            $pdo->commit();
            logActivity('Settings', 'UPDATE', 'all', 'Consolidated System Settings Update', [], $settingsToSave);

            echo json_encode([
                'status' => 'success',
                'company_id' => $targetCompanyId,
                'count' => count($settingsToSave)
            ]);
        } catch (\Throwable $e) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            echo json_encode(['status' => 'error', 'message' => $e->getMessage()]);
        }
        break;
    case 'save_login_settings':
        $data = json_decode(file_get_contents('php://input'), true);
        $settings = $data['settings'] ?? $data;
        $keys = [
            'login_user_dropdown',
            'login_show_username',
            'login_show_company',
            'login_show_financial_year',
            'login_single_session_lock'
        ];
        foreach ($keys as $k) {
            if (isset($settings[$k])) {
                $val = strval($settings[$k]);
                // Delete ALL existing rows with this key regardless of company_id so no stale row remains
                $stmtDelAll = $pdo->prepare("DELETE FROM settings WHERE setting_key = ?");
                $stmtDelAll->execute([$k]);

                // Insert global (company 0)
                $stmtIns0 = $pdo->prepare("INSERT INTO settings (company_id, setting_key, setting_value) VALUES (0, ?, ?)");
                $stmtIns0->execute([$k, $val]);

                // Also insert for active company if > 0
                if ($company_id > 0) {
                    $stmtInsCo = $pdo->prepare("INSERT INTO settings (company_id, setting_key, setting_value) VALUES (?, ?, ?)");
                    $stmtInsCo->execute([$company_id, $k, $val]);
                }
            }
        }
        echo json_encode(['status' => 'success', 'settings' => $settings]);
        break;

    case 'get_login_settings':
        $keys = [
            'login_user_dropdown',
            'login_show_username',
            'login_show_company',
            'login_show_financial_year',
            'login_single_session_lock',
            'security_404_active',
            'security_404_target_erp',
            'security_404_target_pos',
            'security_404_target_digital_invoice',
            'security_404_code'
        ];
        $in = str_repeat('?,', count($keys) - 1) . '?';
        $stmt = $pdo->prepare("SELECT setting_key, setting_value FROM settings WHERE (company_id = 0 OR company_id = ?) AND setting_key IN ($in) ORDER BY id ASC");
        $stmt->execute(array_merge([$company_id], $keys));
        $fetched = $stmt->fetchAll(PDO::FETCH_KEY_PAIR);
        $defaults = [
            'login_user_dropdown' => '1',
            'login_show_username' => '1',
            'login_show_company' => '1',
            'login_show_financial_year' => '1',
            'login_single_session_lock' => '1'
        ];
        $settings = array_merge($defaults, $fetched);
        echo json_encode(['status' => 'success', 'settings' => $settings]);
        break;

    case 'get_global_setting':
        $key = $_GET['key'] ?? '';
        $stmt = $pdo->prepare("SELECT setting_value FROM settings WHERE company_id = 0 AND setting_key = ? ORDER BY id DESC LIMIT 1");
        $stmt->execute([$key]);
        $row = $stmt->fetch();
        echo json_encode(['value' => $row ? $row['setting_value'] : null]);
        break;

    case 'get_db_name':
        echo json_encode(['db_name' => $db]);
        break;

    case 'save_global_setting':
        $data = json_decode(file_get_contents('php://input'), true);
        $key = $data['key'] ?? '';
        $value = isset($data['value']) ? strval($data['value']) : '';
        
        if (strpos($key, 'login_') === 0) {
            $stmtDelAll = $pdo->prepare("DELETE FROM settings WHERE setting_key = ?");
            $stmtDelAll->execute([$key]);
            $stmt0 = $pdo->prepare("INSERT INTO settings (company_id, setting_key, setting_value) VALUES (0, ?, ?)");
            $stmt0->execute([$key, $value]);
            if ($company_id > 0) {
                $stmtCo = $pdo->prepare("INSERT INTO settings (company_id, setting_key, setting_value) VALUES (?, ?, ?)");
                $stmtCo->execute([$company_id, $key, $value]);
            }
        } else {
            $stmtDel = $pdo->prepare("DELETE FROM settings WHERE company_id = 0 AND setting_key = ?");
            $stmtDel->execute([$key]);
            $stmt = $pdo->prepare("INSERT INTO settings (company_id, setting_key, setting_value) VALUES (0, ?, ?)");
            $stmt->execute([$key, $value]);
        }
        echo json_encode(['status' => 'success', 'value' => $value]);
        break;

    case 'get_setting':
        $key = $_GET['key'] ?? '';
        $stmt = $pdo->prepare("SELECT setting_value FROM settings WHERE company_id = ? AND setting_key = ? ORDER BY id DESC LIMIT 1");
        $stmt->execute([$company_id, $key]);
        $row = $stmt->fetch();
        if (!$row && $company_id != 0) {
            $stmt0 = $pdo->prepare("SELECT setting_value FROM settings WHERE company_id = 0 AND setting_key = ? ORDER BY id DESC LIMIT 1");
            $stmt0->execute([$key]);
            $row = $stmt0->fetch();
        }
        echo json_encode(['value' => $row ? $row['setting_value'] : null]);
        break;

    case 'save_bulk_settings':
        $data = json_decode(file_get_contents('php://input'), true);
        $settings = $data['settings'] ?? [];
        
        try {
            // Fetch before states
            $keys = array_column($settings, 'key');
            $before_data = [];
            if (!empty($keys)) {
                $in = str_repeat('?,', count($keys) - 1) . '?';
                $stmt_before = $pdo->prepare("SELECT setting_key, setting_value FROM settings WHERE company_id = ? AND setting_key IN ($in)");
                $stmt_before->execute(array_merge([$company_id], $keys));
                $before_data = $stmt_before->fetchAll(PDO::FETCH_KEY_PAIR);
            }

            $pdo->beginTransaction();
            $stmt = $pdo->prepare("INSERT INTO settings (company_id, setting_key, setting_value) 
                                   VALUES (?, ?, ?) 
                                   ON DUPLICATE KEY UPDATE setting_value = ?");
            foreach ($settings as $s) {
                $val = isset($s['value']) ? strval($s['value']) : null;
                $stmt->execute([$company_id, $s['key'] ?? '', $val, $val]);
            }
            $pdo->commit();

            // Fetch after states
            $after_data = [];
            if (!empty($keys)) {
                $in = str_repeat('?,', count($keys) - 1) . '?';
                $stmt_after = $pdo->prepare("SELECT setting_key, setting_value FROM settings WHERE company_id = ? AND setting_key IN ($in)");
                $stmt_after->execute(array_merge([$company_id], $keys));
                $after_data = $stmt_after->fetchAll(PDO::FETCH_KEY_PAIR);
            }
            logActivity('Settings', 'UPDATE', 'bulk', 'Bulk Settings Update', $before_data, $after_data);

            echo json_encode(['status' => 'success']);
        } catch (\Throwable $e) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            file_put_contents(__DIR__ . '/../scratch/settings_error.log', date('Y-m-d H:i:s') . ' - ' . $e->getMessage() . "\n", FILE_APPEND);
            echo json_encode(['status' => 'error', 'message' => $e->getMessage()]);
        }
        break;

    case 'save_setting':
        $data = json_decode(file_get_contents('php://input'), true);
        $key = $data['key'] ?? '';
        $value = isset($data['value']) ? strval($data['value']) : '';
        if (isset($data['company_id']) && $data['company_id'] !== '') {
            $company_id = intval($data['company_id']);
        }
        
        $stmt_before = $pdo->prepare("SELECT setting_value FROM settings WHERE company_id = ? AND setting_key = ? ORDER BY id DESC LIMIT 1");
        $stmt_before->execute([$company_id, $key]);
        $before_val = $stmt_before->fetchColumn();
        $before_data = $before_val !== false ? [$key => $before_val] : [];
        
        // Remove existing entries to ensure no stale duplicates exist
        $stmtDel = $pdo->prepare("DELETE FROM settings WHERE company_id = ? AND setting_key = ?");
        $stmtDel->execute([$company_id, $key]);
        
        $stmt = $pdo->prepare("INSERT INTO settings (company_id, setting_key, setting_value) VALUES (?, ?, ?)");
        $stmt->execute([$company_id, $key, $value]);

        // For module & permission keys and login keys, sync to global (company 0) as fallback
        if (strpos($key, 'login_') === 0 || in_array($key, ['pos_allow_add_branch', 'pos_allow_fbr_integration', 'fbr_allow_integration_settings', 'module_fbr_enabled', 'module_pos_enabled', 'module_customer_portal_enabled'])) {
            $stmtDel0 = $pdo->prepare("DELETE FROM settings WHERE company_id = 0 AND setting_key = ?");
            $stmtDel0->execute([$key]);
            $stmt0 = $pdo->prepare("INSERT INTO settings (company_id, setting_key, setting_value) VALUES (0, ?, ?)");
            $stmt0->execute([$key, $value]);
        }
        
        $after_data = [$key => $value];
        logActivity('Settings', 'UPDATE', $key, 'Setting: ' . $key, $before_data, $after_data);
        
        echo json_encode(['status' => 'success', 'value' => $value]);
        break;

    case 'save_dashboard_settings':
        $raw = file_get_contents('php://input');
        $data = json_decode($raw, true) ?: [];
        
        // Extract the actual config object whether it was sent as { config: {...} }, { dashboard_customization: {...} }, or direct {...}
        $actualConfig = null;
        if (isset($data['config']) && is_array($data['config'])) {
            $actualConfig = $data['config'];
        } elseif (isset($data['dashboard_customization']) && is_array($data['dashboard_customization'])) {
            $actualConfig = $data['dashboard_customization'];
        } else {
            $actualConfig = $data;
            unset($actualConfig['company_id']);
        }
        
        $configJson = json_encode($actualConfig);
        $targetCompanyId = intval($data['company_id'] ?? $company_id);
        if ($targetCompanyId <= 0) $targetCompanyId = 1;
        
        $stmtDel = $pdo->prepare("DELETE FROM settings WHERE company_id = ? AND setting_key = 'dashboard_customization'");
        $stmtDel->execute([$targetCompanyId]);
        
        $stmt = $pdo->prepare("INSERT INTO settings (company_id, setting_key, setting_value) VALUES (?, 'dashboard_customization', ?)");
        $stmt->execute([$targetCompanyId, $configJson]);
        
        // Also save as global company 0 fallback
        $stmtDel0 = $pdo->prepare("DELETE FROM settings WHERE company_id = 0 AND setting_key = 'dashboard_customization'");
        $stmtDel0->execute();
        $stmt0 = $pdo->prepare("INSERT INTO settings (company_id, setting_key, setting_value) VALUES (0, 'dashboard_customization', ?)");
        $stmt0->execute([$configJson]);
        
        echo json_encode([
            'status' => 'success',
            'data' => $actualConfig,
            'dashboard_customization' => $actualConfig,
            'config' => $actualConfig
        ]);
        break;

    case 'get_dashboard_settings':
        $targetCompanyId = intval($_GET['company_id'] ?? $company_id);
        $stmt = $pdo->prepare("SELECT setting_value FROM settings WHERE company_id = ? AND setting_key = 'dashboard_customization' ORDER BY id DESC LIMIT 1");
        $stmt->execute([$targetCompanyId]);
        $val = $stmt->fetchColumn();
        if (!$val) {
            $stmt0 = $pdo->prepare("SELECT setting_value FROM settings WHERE company_id = 0 AND setting_key = 'dashboard_customization' ORDER BY id DESC LIMIT 1");
            $stmt0->execute();
            $val = $stmt0->fetchColumn();
        }
        
        $parsed = null;
        if ($val) {
            $rawParsed = json_decode($val, true);
            if (isset($rawParsed['config']) && is_array($rawParsed['config'])) {
                $parsed = $rawParsed['config'];
            } elseif (isset($rawParsed['dashboard_customization']) && is_array($rawParsed['dashboard_customization'])) {
                $parsed = $rawParsed['dashboard_customization'];
            } else {
                $parsed = $rawParsed;
            }
        }
        
        echo json_encode([
            'status' => 'success',
            'data' => $parsed,
            'dashboard_customization' => $parsed,
            'config' => $parsed
        ]);
        break;

    case 'get_security_pin_status':
        $pinSettings = getSecurityPinSettings($pdo);
        echo json_encode([
            'status' => 'success',
            'settings' => $pinSettings
        ]);
        break;

    case 'save_security_pin_settings':
        $data = json_decode(file_get_contents('php://input'), true) ?: $_POST;
        $auth = resolveMainAdministratorUser($pdo, intval($data['current_user_id'] ?? 0));
        if (!$auth['is_main_admin']) {
            http_response_code(403);
            echo json_encode(['status' => 'error', 'message' => 'Forbidden: Only Main Administrator can modify Security PIN settings.']);
            break;
        }
        $newPin = isset($data['new_pin']) ? trim((string)$data['new_pin']) : '';
        $confirmPin = isset($data['confirm_pin']) ? trim((string)$data['confirm_pin']) : '';
        if ($newPin !== '' && $newPin !== $confirmPin) {
            echo json_encode(['status' => 'error', 'message' => 'New PIN and Confirm PIN do not match.']);
            break;
        }
        $res = updateMasterSecurityPinSettings($pdo, [
            'pin_on_login' => !empty($data['pin_on_login']),
            'pin_on_balance_sheet' => !empty($data['pin_on_balance_sheet']),
            'pin_on_clear_tx' => !empty($data['pin_on_clear_tx'])
        ], $newPin !== '' ? $newPin : null);

        if (!$res['ok']) {
            echo json_encode(['status' => 'error', 'message' => $res['error'] ?? 'Invalid Security PIN settings.']);
            break;
        }
        logActivity('Security PIN', 'UPDATE', 'master_pin', $newPin !== '' ? 'Updated Master 4-Digit Security PIN & flags' : 'Updated Security PIN lock switches', [], $res['settings']);
        echo json_encode([
            'status' => 'success',
            'pin_changed' => ($newPin !== ''),
            'settings' => $res['settings']
        ]);
        break;
}
?>

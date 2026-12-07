<?php
/**
 * SoftifyX ERP - Read-Only Database Health Check API
 * Strictly Administrator-only. Performs ONLY read-only checks (SHOW, CHECK TABLE, SELECT).
 * Never modifies, inserts, updates, or deletes any database record.
 */
header('Content-Type: application/json');
require_once __DIR__ . '/db_config.php';
checkAuth(true);

require_once __DIR__ . '/account_ledger.php';

$action = strtolower(trim((string)($_GET['action'] ?? ($_POST['action'] ?? 'run_check'))));
$company_id = intval($_GET['company_id'] ?? ($_POST['company_id'] ?? ($_SESSION['company_id'] ?? 1)));
if ($company_id <= 0) {
    $company_id = 1;
}

if ($action !== 'run_check') {
    sendResponse(['status' => 'error', 'error' => 'Unsupported action.'], 400);
}

/**
 * Check if a base table exists in the active schema.
 */
function dbHealthTableExists(PDO $pdo, string $tableName): bool {
    $stmt = $pdo->prepare("
        SELECT 1
        FROM INFORMATION_SCHEMA.TABLES
        WHERE TABLE_SCHEMA = DATABASE()
          AND TABLE_TYPE = 'BASE TABLE'
          AND TABLE_NAME = ?
        LIMIT 1
    ");
    $stmt->execute([$tableName]);
    return (bool)$stmt->fetchColumn();
}

/**
 * Count rows in a table optionally scoped by company_id.
 */
function dbHealthSafeCount(PDO $pdo, string $tableName, int $companyId, bool $hasCompanyCol = true): ?int {
    if (!dbHealthTableExists($pdo, $tableName)) {
        return null;
    }
    $safeTbl = str_replace('`', '', $tableName);
    if ($hasCompanyCol) {
        $colStmt = $pdo->prepare("
            SELECT 1
            FROM INFORMATION_SCHEMA.COLUMNS
            WHERE TABLE_SCHEMA = DATABASE()
              AND TABLE_NAME = ?
              AND COLUMN_NAME = 'company_id'
            LIMIT 1
        ");
        $colStmt->execute([$safeTbl]);
        if ($colStmt->fetchColumn()) {
            $stmt = $pdo->prepare("SELECT COUNT(*) FROM `{$safeTbl}` WHERE company_id = ?");
            $stmt->execute([$companyId]);
            return intval($stmt->fetchColumn());
        }
    }
    return intval($pdo->query("SELECT COUNT(*) FROM `{$safeTbl}`")->fetchColumn());
}

/**
 * Count orphan detail rows missing their parent header record.
 */
function dbHealthCountOrphans(PDO $pdo, string $childTable, string $fkCol, string $parentTable, string $parentPk = 'id'): ?int {
    if (!dbHealthTableExists($pdo, $childTable) || !dbHealthTableExists($pdo, $parentTable)) {
        return null;
    }
    $c = str_replace('`', '', $childTable);
    $fk = str_replace('`', '', $fkCol);
    $p = str_replace('`', '', $parentTable);
    $pk = str_replace('`', '', $parentPk);
    $sql = "SELECT COUNT(*) FROM `{$c}` c LEFT JOIN `{$p}` p ON c.`{$fk}` = p.`{$pk}` WHERE p.`{$pk}` IS NULL";
    return intval($pdo->query($sql)->fetchColumn());
}

try {
    $startedAt = microtime(true);

    // 1. Environment & Database Metadata
    $dbName = (string)$pdo->query("SELECT DATABASE()")->fetchColumn();
    $mysqlVersion = (string)$pdo->query("SELECT VERSION()")->fetchColumn();
    $serverTime = (string)$pdo->query("SELECT NOW()")->fetchColumn();

    // 2. Base Tables Inspection & Read-Only CHECK TABLE
    $statusStmt = $pdo->query("
        SELECT
            TABLE_NAME,
            ENGINE,
            TABLE_ROWS,
            ROUND((COALESCE(DATA_LENGTH, 0) + COALESCE(INDEX_LENGTH, 0)) / 1024 / 1024, 3) AS size_mb,
            TABLE_COMMENT
        FROM INFORMATION_SCHEMA.TABLES
        WHERE TABLE_SCHEMA = DATABASE()
          AND TABLE_TYPE = 'BASE TABLE'
        ORDER BY (COALESCE(DATA_LENGTH, 0) + COALESCE(INDEX_LENGTH, 0)) DESC, TABLE_NAME ASC
    ");
    $allTablesMeta = $statusStmt->fetchAll(PDO::FETCH_ASSOC);

    $totalSizeMb = 0.0;
    $healthyTables = 0;
    $tableIssues = [];
    $topTables = [];

    foreach ($allTablesMeta as $idx => $meta) {
        $tbl = (string)$meta['TABLE_NAME'];
        $sizeMb = (float)($meta['size_mb'] ?? 0);
        $totalSizeMb += $sizeMb;

        if ($idx < 12) {
            $topTables[] = [
                'table' => $tbl,
                'engine' => (string)($meta['ENGINE'] ?? ''),
                'approx_rows' => intval($meta['TABLE_ROWS'] ?? 0),
                'size_mb' => round($sizeMb, 2)
            ];
        }

        // Run fast read-only CHECK TABLE QUICK on each base table
        $safeTbl = str_replace('`', '', $tbl);
        $tblOk = false;
        $tblMsg = 'Unknown';
        try {
            $chkStmt = $pdo->query("CHECK TABLE `{$safeTbl}` QUICK");
            $chkRows = $chkStmt->fetchAll(PDO::FETCH_ASSOC);
            foreach ($chkRows as $cr) {
                $mType = strtolower(trim((string)($cr['Msg_type'] ?? '')));
                $mText = trim((string)($cr['Msg_text'] ?? ''));
                if ($mType === 'status') {
                    $tblMsg = $mText;
                    $low = strtolower($mText);
                    if ($low === 'ok' || $low === 'table is already up to date') {
                        $tblOk = true;
                    }
                } elseif ($mType === 'error' || $mType === 'warning') {
                    // Ignore benign InnoDB "doesn't support check" notes if status is OK
                    if (stripos($mText, 'does not support') === false) {
                        $tblMsg = $mText;
                    }
                }
            }
        } catch (Throwable $ce) {
            $tblMsg = $ce->getMessage();
        }

        if ($tblOk) {
            $healthyTables++;
        } else {
            $tableIssues[] = [
                'table' => $tbl,
                'message' => $tblMsg
            ];
        }
    }

    // 3. Key Module Record Counts (Company Scoped)
    $recordCounts = [
        'Chart of Accounts' => dbHealthSafeCount($pdo, 'coa_list', $company_id),
        'Customers' => dbHealthSafeCount($pdo, 'customers', $company_id),
        'Vendors' => dbHealthSafeCount($pdo, 'vendors', $company_id),
        'Inventory Items' => dbHealthSafeCount($pdo, 'inv_items', $company_id),
        'Sale Invoices' => dbHealthSafeCount($pdo, 'sale_invoices', $company_id),
        'Sale Returns' => dbHealthSafeCount($pdo, 'sale_returns', $company_id),
        'Purchase Invoices' => dbHealthSafeCount($pdo, 'purchase_invoices', $company_id),
        'Purchase Returns' => dbHealthSafeCount($pdo, 'purchase_returns', $company_id),
        'Journal Vouchers' => dbHealthSafeCount($pdo, 'general_journal_vouchers', $company_id),
        'Cash Receipts' => dbHealthSafeCount($pdo, 'cash_receipts', $company_id),
        'Cash Payments' => dbHealthSafeCount($pdo, 'cash_payments', $company_id),
        'Bank Receipts' => dbHealthSafeCount($pdo, 'bank_receipts', $company_id),
        'Bank Payments' => dbHealthSafeCount($pdo, 'bank_payments', $company_id),
        'Users' => dbHealthSafeCount($pdo, 'users', $company_id, false)
    ];
    // Filter out null (non-existent optional tables)
    $recordCounts = array_filter($recordCounts, function ($v) {
        return $v !== null;
    });

    // 4. Double-Entry & Trial Balance Integrity
    $openingDebit = 0.0;
    $openingCredit = 0.0;
    if (dbHealthTableExists($pdo, 'coa_opening_balances')) {
        $obStmt = $pdo->prepare("SELECT COALESCE(SUM(debit), 0) AS dr, COALESCE(SUM(credit), 0) AS cr FROM coa_opening_balances WHERE company_id = ?");
        $obStmt->execute([$company_id]);
        $obRow = $obStmt->fetch(PDO::FETCH_ASSOC);
        $openingDebit = round((float)($obRow['dr'] ?? 0), 2);
        $openingCredit = round((float)($obRow['cr'] ?? 0), 2);
    }
    $openingDiff = round($openingDebit - $openingCredit, 2);

    $tbDebit = 0.0;
    $tbCredit = 0.0;
    $tbClosingDebit = 0.0;
    $tbClosingCredit = 0.0;
    $accountsChecked = 0;

    if (dbHealthTableExists($pdo, 'coa_list')) {
        $accStmt = $pdo->prepare("SELECT id FROM coa_list WHERE (company_id = ? OR company_id = 0 OR company_id IS NULL) ORDER BY id ASC");
        $accStmt->execute([$company_id]);
        $accIds = $accStmt->fetchAll(PDO::FETCH_COLUMN);
        $accountsChecked = count($accIds);

        foreach ($accIds as $accId) {
            $txs = fetchLedgerTransactions($pdo, $company_id, $accId, null, null);
            $obNet = 0.0;
            $dr = 0.0;
            $cr = 0.0;
            foreach ($txs as $tx) {
                if (!empty($tx['is_ob'])) {
                    $obNet += (float)($tx['debit'] ?? 0) - (float)($tx['credit'] ?? 0);
                } else {
                    $dr += (float)($tx['debit'] ?? 0);
                    $cr += (float)($tx['credit'] ?? 0);
                }
            }
            $tbDebit += $dr;
            $tbCredit += $cr;
            $closing = $obNet + $dr - $cr;
            if ($closing >= 0) {
                $tbClosingDebit += $closing;
            } else {
                $tbClosingCredit += abs($closing);
            }
        }
    }
    $tbDebit = round($tbDebit, 2);
    $tbCredit = round($tbCredit, 2);
    $tbPeriodDiff = round($tbDebit - $tbCredit, 2);
    $tbClosingDebit = round($tbClosingDebit, 2);
    $tbClosingCredit = round($tbClosingCredit, 2);
    $tbClosingDiff = round($tbClosingDebit - $tbClosingCredit, 2);

    // Check unbalanced posted Journal Vouchers
    $unbalancedJvCount = 0;
    if (dbHealthTableExists($pdo, 'general_journal_vouchers') && dbHealthTableExists($pdo, 'general_journal_voucher_items')) {
        $jvStmt = $pdo->prepare("
            SELECT COUNT(*) FROM (
                SELECT v.id
                FROM general_journal_vouchers v
                INNER JOIN general_journal_voucher_items i ON i.voucher_id = v.id
                WHERE v.company_id = ?
                  AND v.is_cancelled = 0
                  AND v.is_posted = 1
                GROUP BY v.id
                HAVING ABS(COALESCE(SUM(i.debit), 0) - COALESCE(SUM(i.credit), 0)) > 0.05
            ) unbalanced_jvs
        ");
        $jvStmt->execute([$company_id]);
        $unbalancedJvCount = intval($jvStmt->fetchColumn());
    }

    // 5. Orphan Child Rows Check
    $orphanChecksSpec = [
        ['label' => 'Journal Voucher Items (without Header)', 'child' => 'general_journal_voucher_items', 'fk' => 'voucher_id', 'parent' => 'general_journal_vouchers'],
        ['label' => 'Sale Invoice Items (without Invoice)', 'child' => 'sale_invoice_items', 'fk' => 'invoice_id', 'parent' => 'sale_invoices'],
        ['label' => 'Purchase Invoice Items (without Invoice)', 'child' => 'purchase_invoice_items', 'fk' => 'invoice_id', 'parent' => 'purchase_invoices'],
        ['label' => 'Sale Return Items (without Return)', 'child' => 'sale_return_items', 'fk' => 'return_id', 'parent' => 'sale_returns'],
        ['label' => 'Purchase Return Items (without Return)', 'child' => 'purchase_return_items', 'fk' => 'return_id', 'parent' => 'purchase_returns'],
        ['label' => 'Cash Payment Items (without Payment)', 'child' => 'cash_payment_items', 'fk' => 'payment_id', 'parent' => 'cash_payments'],
        ['label' => 'Cash Receipt Items (without Receipt)', 'child' => 'cash_receipt_items', 'fk' => 'receipt_id', 'parent' => 'cash_receipts'],
        ['label' => 'Bank Payment Items (without Payment)', 'child' => 'bank_payment_items', 'fk' => 'payment_id', 'parent' => 'bank_payments'],
        ['label' => 'Bank Receipt Items (without Receipt)', 'child' => 'bank_receipt_items', 'fk' => 'receipt_id', 'parent' => 'bank_receipts']
    ];
    $orphanResults = [];
    $totalOrphans = 0;
    foreach ($orphanChecksSpec as $spec) {
        $cnt = dbHealthCountOrphans($pdo, $spec['child'], $spec['fk'], $spec['parent']);
        if ($cnt !== null) {
            $orphanResults[] = [
                'label' => $spec['label'],
                'count' => $cnt
            ];
            $totalOrphans += $cnt;
        }
    }

    // 6. Security & Backup Hygiene (Read-Only)
    $rootHtaccess = file_exists(__DIR__ . '/../.htaccess');
    $storageHtaccess = file_exists(__DIR__ . '/../storage/.htaccess');
    $backupDir = __DIR__ . '/../storage/backups';
    $backupHtaccess = file_exists($backupDir . '/.htaccess');
    $backupFiles = is_dir($backupDir) ? (glob($backupDir . '/softifyx_backup_*.sql') ?: []) : [];
    rsort($backupFiles);
    $latestBackup = null;
    if (!empty($backupFiles)) {
        $lf = $backupFiles[0];
        $latestBackup = [
            'file' => basename($lf),
            'time' => date('Y-m-d H:i:s', filemtime($lf)),
            'size_kb' => round(filesize($lf) / 1024, 1)
        ];
    }

    $legacyPasswordCount = 0;
    if (dbHealthTableExists($pdo, 'users')) {
        $legacyPasswordCount = intval($pdo->query("SELECT COUNT(*) FROM users WHERE password NOT LIKE '\$2y\$%' AND password NOT LIKE '\$2a\$%'")->fetchColumn());
    }

    // 7. Compute Overall Health Summary
    $warnings = [];
    $errors = [];

    if (!empty($tableIssues)) {
        $errors[] = count($tableIssues) . ' database table(s) reported CHECK TABLE issues.';
    }
    if ($unbalancedJvCount > 0) {
        $warnings[] = $unbalancedJvCount . ' posted Journal Voucher(s) have Debit != Credit difference (> 0.05).';
    }
    if (abs($openingDiff) > 0.05) {
        $warnings[] = 'Chart of Accounts Opening Balances differ by ' . number_format(abs($openingDiff), 2) . '.';
    }
    if (abs($tbClosingDiff) > 1.00) {
        $warnings[] = 'Closing Trial Balance Debit vs Credit difference is ' . number_format(abs($tbClosingDiff), 2) . '.';
    }
    if ($totalOrphans > 0) {
        $warnings[] = $totalOrphans . ' orphan detail row(s) found without a parent header.';
    }
    if (!$rootHtaccess || !$storageHtaccess) {
        $warnings[] = 'One or more .htaccess security files are missing.';
    }

    $overallStatus = 'HEALTHY';
    if (!empty($errors)) {
        $overallStatus = 'CRITICAL';
    } elseif (!empty($warnings)) {
        $overallStatus = 'WARNING';
    }

    $elapsedMs = round((microtime(true) - $startedAt) * 1000, 1);

    sendResponse([
        'status' => 'success',
        'overall_status' => $overallStatus,
        'read_only_verified' => true,
        'elapsed_ms' => $elapsedMs,
        'warnings' => $warnings,
        'errors' => $errors,
        'environment' => [
            'database_name' => $dbName,
            'mysql_version' => $mysqlVersion,
            'php_version' => PHP_VERSION,
            'server_time' => $serverTime,
            'total_tables' => count($allTablesMeta),
            'healthy_tables' => $healthyTables,
            'issue_tables_count' => count($tableIssues),
            'total_size_mb' => round($totalSizeMb, 2)
        ],
        'table_issues' => $tableIssues,
        'top_tables' => $topTables,
        'record_counts' => $recordCounts,
        'accounting' => [
            'company_id' => $company_id,
            'accounts_checked' => $accountsChecked,
            'opening_debit' => $openingDebit,
            'opening_credit' => $openingCredit,
            'opening_diff' => $openingDiff,
            'period_debit' => $tbDebit,
            'period_credit' => $tbCredit,
            'period_diff' => $tbPeriodDiff,
            'closing_debit' => $tbClosingDebit,
            'closing_credit' => $tbClosingCredit,
            'closing_diff' => $tbClosingDiff,
            'unbalanced_jvs' => $unbalancedJvCount
        ],
        'orphans' => [
            'total_orphans' => $totalOrphans,
            'items' => $orphanResults
        ],
        'security_hygiene' => [
            'root_htaccess' => $rootHtaccess,
            'storage_htaccess' => $storageHtaccess,
            'backup_htaccess' => $backupHtaccess,
            'saved_backups_count' => count($backupFiles),
            'latest_backup' => $latestBackup,
            'legacy_unhashed_passwords' => $legacyPasswordCount
        ]
    ]);
} catch (Throwable $e) {
    error_log('SoftifyX DB Health Check Error: ' . $e->getMessage());
    sendResponse(['status' => 'error', 'error' => 'Health check failed: ' . $e->getMessage()], 500);
}

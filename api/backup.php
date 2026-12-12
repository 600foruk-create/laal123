<?php
require_once 'db_config.php';

// Allow large operations for backup
ini_set('memory_limit', '512M');
ini_set('max_execution_time', '300');

$action = $_GET['action'] ?? '';
$format = strtolower($_GET['format'] ?? 'json'); // Default to json for frontend integration
$filename = 'softifyx_backup_' . date('Y-m-d_H-i-s');

function formatBackupBytes($bytes, $precision = 2) {
    $units = ['B', 'KB', 'MB', 'GB', 'TB'];
    $bytes = max($bytes, 0);
    $pow = floor(($bytes ? log($bytes) : 0) / log(1024));
    $pow = min($pow, count($units) - 1);
    $bytes /= pow(1024, $pow);
    return round($bytes, $precision) . ' ' . $units[$pow];
}

function generateJsonBackupFile($pdo, $jsonFilePath, $dbName, $tables = null) {
    if (!$tables) {
        $tables_stmt = $pdo->query("SHOW TABLES");
        $tables = $tables_stmt->fetchAll(PDO::FETCH_COLUMN);
    }
    $jf = fopen($jsonFilePath, 'w');
    if (!$jf) return false;
    fwrite($jf, "{\n");
    fwrite($jf, '"_database_name": ' . json_encode($dbName) . ",\n");
    $first_tbl = true;
    foreach ($tables as $table) {
        if (!$first_tbl) fwrite($jf, ",\n");
        $first_tbl = false;
        fwrite($jf, json_encode($table, JSON_UNESCAPED_UNICODE) . ": [");
        $s = $pdo->query("SELECT * FROM `$table`");
        $first_r = true;
        while ($r = $s->fetch(PDO::FETCH_ASSOC)) {
            if (!$first_r) fwrite($jf, ",");
            $first_r = false;
            fwrite($jf, json_encode($r, JSON_UNESCAPED_UNICODE | JSON_PARTIAL_OUTPUT_ON_ERROR | JSON_INVALID_UTF8_IGNORE));
        }
        fwrite($jf, "]");
    }
    fwrite($jf, "\n}");
    fclose($jf);
    return true;
}

function getBackupRetentionDays($pdo) {
    try {
        $st = $pdo->prepare("SELECT setting_value FROM settings WHERE company_id = 0 AND setting_key = 'backup_retention_days' ORDER BY id DESC LIMIT 1");
        $st->execute();
        $val = intval($st->fetchColumn() ?: 30);
        if ($val < 1) $val = 30;
        if ($val > 3650) $val = 3650;
        return $val;
    } catch (Exception $e) {
        return 30;
    }
}

function pruneOldBackups($backupDir, $keepCount = 30) {
    $existingBackups = glob($backupDir . '/softifyx_backup_*.sql');
    if (count($existingBackups) > $keepCount) {
        sort($existingBackups);
        $toDelete = array_slice($existingBackups, 0, count($existingBackups) - $keepCount);
        foreach ($toDelete as $f) {
            @unlink($f);
            $jsonF = preg_replace('/\.sql$/', '.json', $f);
            if (file_exists($jsonF)) @unlink($jsonF);
        }
    }
}

function runServerBackupEngine($pdo, $forceNew = false) {
    global $db;
    $backupDir = __DIR__ . '/../storage/backups';
    if (!is_dir($backupDir)) {
        @mkdir($backupDir, 0755, true);
    }

    // Protect backup directory against direct browser access
    $htFile = $backupDir . '/.htaccess';
    if (!file_exists($htFile)) {
        @file_put_contents($htFile, "<FilesMatch \".*\">\n    Order Allow,Deny\n    Deny from all\n</FilesMatch>\n");
    }

    $stamp = $forceNew ? date('Y_m_d_His') : date('Y_m_d');
    $dailySqlFile = $backupDir . '/softifyx_backup_' . $stamp . '.sql';
    $dailyJsonFile = $backupDir . '/softifyx_backup_' . $stamp . '.json';
    
    // If not forcing a new file and today's backup already exists and is non-empty, return it
    if (!$forceNew && file_exists($dailySqlFile) && filesize($dailySqlFile) > 2000) {
        if (!file_exists($dailyJsonFile)) {
            generateJsonBackupFile($pdo, $dailyJsonFile, $db);
        }
        return [
            'status' => 'success',
            'action' => 'existing',
            'file' => basename($dailySqlFile),
            'base_name' => 'softifyx_backup_' . $stamp,
            'sql_file' => basename($dailySqlFile),
            'json_file' => basename($dailyJsonFile),
            'size' => filesize($dailySqlFile),
            'formatted_size' => formatBackupBytes(filesize($dailySqlFile)),
            'timestamp' => date('Y-m-d H:i:s', filemtime($dailySqlFile))
        ];
    }

    // 1. Generate SQL File
    $fh = fopen($dailySqlFile, 'w');
    if (!$fh) {
        throw new Exception('Unable to create backup file in storage/backups. Check folder permissions.');
    }

    $tables_stmt = $pdo->query("SHOW TABLES");
    $tables = $tables_stmt->fetchAll(PDO::FETCH_COLUMN);

    fwrite($fh, "-- ========================================================\n");
    fwrite($fh, "-- SoftifyX ERP Automated Server Backup\n");
    fwrite($fh, "-- Generated: " . date('Y-m-d H:i:s') . "\n");
    fwrite($fh, "-- System: SoftifyX Financials ERP v128\n");
    fwrite($fh, "-- ========================================================\n\n");
    fwrite($fh, "SET FOREIGN_KEY_CHECKS=0;\n");
    fwrite($fh, "SET SQL_MODE = \"NO_AUTO_VALUE_ON_ZERO\";\n");
    fwrite($fh, "SET time_zone = \"+05:00\";\n\n");

    foreach ($tables as $table) {
        $create_stmt = $pdo->query("SHOW CREATE TABLE `$table`")->fetch(PDO::FETCH_ASSOC);
        $create_sql = $create_stmt['Create Table'] ?? '';
        fwrite($fh, "DROP TABLE IF EXISTS `$table`;\n" . $create_sql . ";\n\n");

        $stmt = $pdo->query("SELECT * FROM `$table`");
        $rows_batch = [];
        $sample_row = null;
        while ($row = $stmt->fetch(PDO::FETCH_ASSOC)) {
            $sample_row = $row;
            $escaped = [];
            foreach ($row as $val) {
                $escaped[] = ($val === null) ? "NULL" : $pdo->quote($val);
            }
            $rows_batch[] = "(" . implode(", ", $escaped) . ")";
            if (count($rows_batch) >= 100) {
                $cols = array_map(function($c) { return "`$c`"; }, array_keys($sample_row));
                fwrite($fh, "INSERT INTO `$table` (" . implode(", ", $cols) . ") VALUES\n" . implode(",\n", $rows_batch) . ";\n");
                $rows_batch = [];
            }
        }
        if (!empty($rows_batch) && $sample_row) {
            $cols = array_map(function($c) { return "`$c`"; }, array_keys($sample_row));
            fwrite($fh, "INSERT INTO `$table` (" . implode(", ", $cols) . ") VALUES\n" . implode(",\n", $rows_batch) . ";\n\n");
        }
    }
    fwrite($fh, "SET FOREIGN_KEY_CHECKS=1;\n");
    fwrite($fh, "-- Backup complete. Total tables: " . count($tables) . "\n");
    fclose($fh);

    // 2. Generate matching JSON file
    generateJsonBackupFile($pdo, $dailyJsonFile, $db, $tables);

    // Prune backups older than configured retention days
    $retentionDays = getBackupRetentionDays($pdo);
    pruneOldBackups($backupDir, $retentionDays);

    return [
        'status' => 'success',
        'action' => 'created',
        'file' => basename($dailySqlFile),
        'base_name' => 'softifyx_backup_' . $stamp,
        'sql_file' => basename($dailySqlFile),
        'json_file' => basename($dailyJsonFile),
        'size' => filesize($dailySqlFile),
        'formatted_size' => formatBackupBytes(filesize($dailySqlFile)),
        'timestamp' => date('Y-m-d H:i:s')
    ];
}

// 1. Silent Daily Auto-Check (runs non-blocking when users open ERP)
if ($action === 'check_daily') {
    header('Content-Type: application/json; charset=utf-8');
    try {
        $result = runServerBackupEngine($pdo, false);
        echo json_encode($result);
        exit;
    } catch (Exception $e) {
        echo json_encode(['status' => 'error', 'message' => $e->getMessage()]);
        exit;
    }
}

// 2. Automated Daily Server-Side Backup (Force or standard)
if ($action === 'auto_save' || $action === 'create_now') {
    header('Content-Type: application/json; charset=utf-8');
    try {
        $force = ($action === 'create_now');
        $result = runServerBackupEngine($pdo, $force);
        echo json_encode($result);
        exit;
    } catch (Exception $e) {
        echo json_encode(['status' => 'error', 'message' => $e->getMessage()]);
        exit;
    }
}

// 3. List Stored Server Backups for Admin UI
if ($action === 'list_backups') {
    header('Content-Type: application/json; charset=utf-8');
    try {
        $backupDir = __DIR__ . '/../storage/backups';
        $list = [];
        if (is_dir($backupDir)) {
            $files = glob($backupDir . '/softifyx_backup_*.sql');
            if ($files) {
                // Sort newest first
                usort($files, function($a, $b) {
                    return filemtime($b) - filemtime($a);
                });
                foreach ($files as $filePath) {
                    $mtime = filemtime($filePath);
                    $sz = filesize($filePath);
                    $baseName = preg_replace('/\.sql$/', '', basename($filePath));
                    $jsonPath = $backupDir . '/' . $baseName . '.json';
                    
                    // If json file doesn't exist yet, generate it on demand
                    if (!file_exists($jsonPath)) {
                        generateJsonBackupFile($pdo, $jsonPath, $db);
                    }
                    $jsonSize = file_exists($jsonPath) ? filesize($jsonPath) : 0;

                    $list[] = [
                        'file' => basename($filePath),
                        'base_name' => $baseName,
                        'sql_file' => $baseName . '.sql',
                        'json_file' => $baseName . '.json',
                        'date' => date('Y-m-d', $mtime),
                        'time' => date('H:i:s', $mtime),
                        'formatted_date' => date('d-M-Y, h:i A', $mtime),
                        'size' => $sz,
                        'formatted_size' => formatBackupBytes($sz),
                        'json_size' => $jsonSize,
                        'formatted_json_size' => formatBackupBytes($jsonSize),
                        'is_today' => (date('Y-m-d', $mtime) === date('Y-m-d'))
                    ];
                }
            }
        }
        echo json_encode(['status' => 'success', 'backups' => $list, 'retention_days' => getBackupRetentionDays($pdo)]);
        exit;
    } catch (Exception $e) {
        echo json_encode(['status' => 'error', 'message' => $e->getMessage()]);
        exit;
    }
}

// ======================================================
// ACTION: SAVE BACKUP RETENTION DAYS
// ======================================================
if ($action === 'save_retention_days') {
    header('Content-Type: application/json');
    try {
        $input = json_decode(file_get_contents('php://input'), true) ?? $_POST;
        $days = intval($input['days'] ?? 30);
        if ($days < 1 || $days > 3650) {
            echo json_encode(['status' => 'error', 'message' => 'Retention days 1 se 3650 ke darmiyan honi chahiye.']);
            exit;
        }
        $pdo->exec("CREATE TABLE IF NOT EXISTS settings (
            id INT AUTO_INCREMENT PRIMARY KEY,
            company_id INT NOT NULL,
            setting_key VARCHAR(100) NOT NULL,
            setting_value TEXT,
            UNIQUE KEY `unique_setting_per_company` (company_id, setting_key)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;");
        $pdo->prepare("DELETE FROM settings WHERE company_id = 0 AND setting_key = 'backup_retention_days'")->execute();
        $pdo->prepare("INSERT INTO settings (company_id, setting_key, setting_value) VALUES (0, 'backup_retention_days', ?)")->execute([strval($days)]);

        $backupDir = __DIR__ . '/../storage/backups';
        if (is_dir($backupDir)) {
            pruneOldBackups($backupDir, $days);
        }

        echo json_encode(['status' => 'success', 'retention_days' => $days, 'message' => "Backup retention $days days par save ho gaya!"]);
        exit;
    } catch (Exception $e) {
        echo json_encode(['status' => 'error', 'message' => $e->getMessage()]);
        exit;
    }
}

// 4. Secure Download of Server Backup File (.sql or .json)
if ($action === 'download_file') {
    $reqFile = basename($_GET['file'] ?? '');
    if (!$reqFile || !preg_match('/^softifyx_backup_[\w\-]+\.(sql|json)$/', $reqFile)) {
        die('Invalid backup file requested.');
    }
    $backupDir = __DIR__ . '/../storage/backups';
    $filePath = $backupDir . '/' . $reqFile;

    // If json requested but not yet on disk, generate it now
    if (!file_exists($filePath) && str_ends_with($reqFile, '.json')) {
        generateJsonBackupFile($pdo, $filePath, $db);
    }

    if (!file_exists($filePath)) {
        die('Requested backup file does not exist on server.');
    }

    $isJson = str_ends_with($reqFile, '.json');
    header('Content-Description: File Transfer');
    header('Content-Type: ' . ($isJson ? 'application/json' : 'application/sql') . '; charset=utf-8');
    header('Content-Disposition: attachment; filename="' . $reqFile . '"');
    header('Expires: 0');
    header('Cache-Control: must-revalidate, post-check=0, pre-check=0');
    header('Pragma: public');
    header('Content-Length: ' . filesize($filePath));
    readfile($filePath);
    exit;
}

// 5. Delete Server Backup (removes both .sql and .json)
if ($action === 'delete_backup') {
    header('Content-Type: application/json; charset=utf-8');
    try {
        $req = basename($_GET['file'] ?? $_POST['file'] ?? '');
        if (!$req || !preg_match('/^softifyx_backup_[\w\-]+(\.sql|\.json)?$/', $req)) {
            echo json_encode(['status' => 'error', 'message' => 'Invalid backup file specified.']);
            exit;
        }
        $baseName = preg_replace('/\.(sql|json)$/', '', $req);
        $backupDir = __DIR__ . '/../storage/backups';
        
        $sqlPath = $backupDir . '/' . $baseName . '.sql';
        $jsonPath = $backupDir . '/' . $baseName . '.json';
        
        $deleted = false;
        if (file_exists($sqlPath)) {
            @unlink($sqlPath);
            $deleted = true;
        }
        if (file_exists($jsonPath)) {
            @unlink($jsonPath);
            $deleted = true;
        }
        
        if ($deleted) {
            echo json_encode(['status' => 'success', 'message' => 'Backup deleted successfully.']);
        } else {
            echo json_encode(['status' => 'error', 'message' => 'Backup file not found on server.']);
        }
        exit;
    } catch (Exception $e) {
        echo json_encode(['status' => 'error', 'message' => $e->getMessage()]);
        exit;
    }
}

// 6. Hostinger / cPanel Cron Job Endpoint
if ($action === 'cron') {
    $cronKey = (string)($_GET['key'] ?? '');
    $expectedCronKey = (string)($backupCronKey ?? 'softifyx_secret_backup_2026');
    if ($cronKey === '' || !hash_equals($expectedCronKey, $cronKey)) {
        http_response_code(403);
        die('Access Denied: Invalid cron secret key.');
    }
    try {
        $result = runServerBackupEngine($pdo, false);
        echo "OK: Backup verified or created successfully.\nFile: " . $result['file'] . "\nSize: " . $result['formatted_size'] . "\nTime: " . $result['timestamp'] . "\n";
        exit;
    } catch (Exception $e) {
        http_response_code(500);
        echo "ERROR: " . $e->getMessage() . "\n";
        exit;
    }
}

try {
    $tables_stmt = $pdo->query("SHOW TABLES");
    $tables = $tables_stmt->fetchAll(PDO::FETCH_COLUMN);

    if ($format === 'sql') {
        header('Content-Type: application/sql; charset=utf-8');
        header('Content-Disposition: attachment; filename="' . $filename . '.sql"');

        echo "-- ========================================================\n";
        echo "-- SoftifyX ERP Database Backup Dump\n";
        echo "-- Generated: " . date('Y-m-d H:i:s') . "\n";
        echo "-- Database: `" . $db . "`\n";
        echo "-- ========================================================\n\n";
        echo "SET FOREIGN_KEY_CHECKS=0;\n";
        echo "SET SQL_MODE = \"NO_AUTO_VALUE_ON_ZERO\";\n";
        echo "SET time_zone = \"+05:00\";\n\n";

        foreach ($tables as $table) {
            $create_stmt = $pdo->query("SHOW CREATE TABLE `$table`")->fetch(PDO::FETCH_ASSOC);
            $create_sql = $create_stmt['Create Table'] ?? '';

            echo "-- --------------------------------------------------------\n";
            echo "-- Table structure for table `$table`\n";
            echo "-- --------------------------------------------------------\n";
            echo "DROP TABLE IF EXISTS `$table`;\n";
            echo $create_sql . ";\n\n";

            $count_stmt = $pdo->query("SELECT COUNT(*) FROM `$table`");
            $row_count = $count_stmt->fetchColumn();
            if ($row_count > 0) {
                echo "-- Dumping data for table `$table`\n";
                $stmt = $pdo->query("SELECT * FROM `$table`");
                $rows_batch = [];
                $sample_row = null;
                while ($row = $stmt->fetch(PDO::FETCH_ASSOC)) {
                    $sample_row = $row;
                    $escaped_values = [];
                    foreach ($row as $val) {
                        if ($val === null) {
                            $escaped_values[] = "NULL";
                        } else {
                            $escaped_values[] = $pdo->quote($val);
                        }
                    }
                    $rows_batch[] = "(" . implode(", ", $escaped_values) . ")";
                    if (count($rows_batch) >= 100) {
                        $cols = array_map(function($c) { return "`$c`"; }, array_keys($sample_row));
                        echo "INSERT INTO `$table` (" . implode(", ", $cols) . ") VALUES\n" . implode(",\n", $rows_batch) . ";\n";
                        $rows_batch = [];
                    }
                }
                if (!empty($rows_batch) && $sample_row) {
                    $cols = array_map(function($c) { return "`$c`"; }, array_keys($sample_row));
                    echo "INSERT INTO `$table` (" . implode(", ", $cols) . ") VALUES\n" . implode(",\n", $rows_batch) . ";\n\n";
                }
            }
        }

        echo "SET FOREIGN_KEY_CHECKS=1;\n";
        echo "-- Backup completed successfully.\n";
        exit;
    }

    // Default JSON format for existing frontend integration
    header('Content-Type: application/json; charset=utf-8');
    
    // Stream output to avoid memory limits
    echo "{";
    echo '"_database_name": ' . json_encode($db) . ',';
    $first_table = true;
    foreach ($tables as $table) {
        if (!$first_table) {
            echo ",";
        }
        $first_table = false;
        
        echo json_encode($table, JSON_UNESCAPED_UNICODE) . ":[";
        
        $stmt = $pdo->query("SELECT * FROM `$table`");
        $first_row = true;
        while ($row = $stmt->fetch(PDO::FETCH_ASSOC)) {
            if (!$first_row) {
                echo ",";
            }
            $first_row = false;
            // Use JSON_PARTIAL_OUTPUT_ON_ERROR and JSON_INVALID_UTF8_IGNORE to prevent failure on malformed data
            echo json_encode($row, JSON_UNESCAPED_UNICODE | JSON_PARTIAL_OUTPUT_ON_ERROR | JSON_INVALID_UTF8_IGNORE);
        }
        echo "]";
    }
    echo "}";
} catch (Exception $e) {
    if (!headers_sent()) {
        header('HTTP/1.1 500 Internal Server Error');
        echo json_encode(['error' => 'Backup failed: ' . $e->getMessage()]);
    } else {
        // If headers are already sent, outputting JSON error might break the structure, but we do what we can
        echo ',"error": ' . json_encode($e->getMessage()) . '}';
    }
}
?>
<?php
header('Content-Type: application/json');
require_once 'db_config.php';
require_once 'account_ledger.php';

$action = $_GET['action'] ?? $_POST['action'] ?? '';
$company_id = $_GET['company_id'] ?? $_POST['company_id'] ?? 1;

if ($_SERVER['REQUEST_METHOD'] === 'GET' && $action === 'get_balances') {
    $from_date = $_GET['from_date'] ?? null;
    $to_date = $_GET['to_date'] ?? null;
    
    $customer_type_id = $_GET['customer_type_id'] ?? null;
    $region_id = $_GET['region_id'] ?? null;
    $sub_region_id = $_GET['sub_region_id'] ?? null;
    $business_sector_id = $_GET['business_sector_id'] ?? null;
    $department_id = $_GET['department_id'] ?? null;
    $employee_id = $_GET['employee_id'] ?? null;

    $sql = "
        SELECT cl.id, cl.code, cl.name, COALESCE(cs.name, 'Other Customers') as group_name,
               COALESCE(NULLIF(TRIM(c.mobile), ''), NULLIF(TRIM(c.telephone), ''), '') as mobile
        FROM coa_list cl
        LEFT JOIN coa_sub cs ON cl.sub_id = cs.id
        LEFT JOIN customers c ON c.coa_list_id = cl.id
        LEFT JOIN employees emp ON c.acc_manager_id = emp.id
        WHERE cl.company_id = ? 
        AND cl.sub_id IN (
            SELECT id FROM coa_sub WHERE 
                main_id IN (
                    SELECT id FROM coa_main WHERE code = '120'
                )
        )
    ";
    $params = [$company_id];

    if ($customer_type_id) {
        $sql .= " AND cl.sub_id = ?";
        $params[] = $customer_type_id;
    }
    if ($region_id) {
        $sql .= " AND c.region_id = ?";
        $params[] = $region_id;
    }
    if ($sub_region_id) {
        $sql .= " AND c.sub_region_id = ?";
        $params[] = $sub_region_id;
    }
    if ($business_sector_id) {
        $sql .= " AND c.business_sector_id = ?";
        $params[] = $business_sector_id;
    }
    if ($department_id) {
        $sql .= " AND emp.department_id = ?";
        $params[] = $department_id;
    }
    if ($employee_id) {
        $sql .= " AND c.acc_manager_id = ?";
        $params[] = $employee_id;
    }

    $sql .= " ORDER BY cl.code ASC";
    
    try {
        $stmt = $pdo->prepare($sql);
        $stmt->execute($params);
        $accounts = $stmt->fetchAll(PDO::FETCH_ASSOC);

        $bulkTotals = fetchBulkAccountTotals($pdo, $company_id, $from_date, $to_date);
        $results = [];
        $show_zero_balance = isset($_GET['show_zero_balance']) && $_GET['show_zero_balance'] === 'true';

        foreach ($accounts as $acc) {
            $accTotals = $bulkTotals[intval($acc['id'])] ?? ['ob' => 0.0, 'debit' => 0.0, 'credit' => 0.0];
            $opening_balance = $accTotals['ob'];
            $debit = $accTotals['debit'];
            $credit = $accTotals['credit'];
            $closing_balance = $opening_balance + $debit - $credit;
            
            $ob_status = $opening_balance < 0 ? 'Credit' : 'Debit';
            $cb_status = $closing_balance < 0 ? 'Credit' : 'Debit';
            if ($show_zero_balance || abs($opening_balance) > 0 || $debit > 0 || $credit > 0) {
                $results[] = [
                    'account_id' => $acc['id'],
                    'account_code' => $acc['code'],
                    'account_name' => $acc['name'],
                    'group_name' => $acc['group_name'],
                    'mobile' => $acc['mobile'] ?? '',
                    'opening_balance' => abs($opening_balance),
                    'ob_status' => $ob_status,
                    'debit' => $debit,
                    'credit' => $credit,
                    'closing_balance' => abs($closing_balance),
                    'cb_status' => $cb_status
                ];
            }
        }

        sendResponse(['balances' => $results]);
    } catch (Exception $e) {
        sendResponse(['error' => $e->getMessage()], 500);
    }
}
?>

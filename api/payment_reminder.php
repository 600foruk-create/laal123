<?php
header('Content-Type: application/json; charset=utf-8');
require_once 'db_config.php';
require_once 'account_ledger.php';

$action = $_GET['action'] ?? $_POST['action'] ?? '';
$company_id = intval($_GET['company_id'] ?? $_POST['company_id'] ?? 1);

// Ensure customer_follow_ups table exists with enhanced fields
try {
    $pdo->exec("CREATE TABLE IF NOT EXISTS customer_follow_ups (
        id INT AUTO_INCREMENT PRIMARY KEY,
        company_id INT NOT NULL,
        serial_no INT NOT NULL DEFAULT 1,
        date DATE,
        event_type VARCHAR(255) DEFAULT 'Follow-up',
        acc_manager_id INT NULL,
        job_id INT NULL,
        customer_coa_id INT NOT NULL,
        contact_person VARCHAR(255) NULL,
        promised_date DATE NULL,
        promised_amount DECIMAL(15,2) DEFAULT 0.00,
        response_type VARCHAR(100) NULL,
        remarks LONGTEXT,
        next_follow_up_date DATE NULL,
        status VARCHAR(50) DEFAULT 'Pending',
        details LONGTEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        INDEX (company_id),
        INDEX (customer_coa_id),
        INDEX (acc_manager_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;");

    // Check and add missing columns if table already existed previously
    $existingCols = $pdo->query("SHOW COLUMNS FROM customer_follow_ups")->fetchAll(PDO::FETCH_COLUMN);
    $neededCols = [
        'contact_person' => "VARCHAR(255) NULL",
        'promised_date' => "DATE NULL",
        'promised_amount' => "DECIMAL(15,2) DEFAULT 0.00",
        'response_type' => "VARCHAR(100) NULL",
        'remarks' => "LONGTEXT NULL",
        'next_follow_up_date' => "DATE NULL",
        'status' => "VARCHAR(50) DEFAULT 'Pending'",
        'details' => "LONGTEXT NULL",
        'event_type' => "VARCHAR(255) DEFAULT 'Follow-up'",
        'serial_no' => "INT NOT NULL DEFAULT 1",
        'date' => "DATE NULL",
        'job_id' => "INT NULL",
        'acc_manager_id' => "INT NULL"
    ];
    foreach ($neededCols as $cName => $cDef) {
        if (!in_array($cName, $existingCols)) {
            $pdo->exec("ALTER TABLE customer_follow_ups ADD COLUMN $cName $cDef");
        }
    }
} catch (Exception $e) {}

// Ensure credit_terms or credit_days exists in customers
try {
    $colCheck = $pdo->query("SHOW COLUMNS FROM customers LIKE 'credit_days'")->fetchAll();
    if (empty($colCheck)) {
        $pdo->exec("ALTER TABLE customers ADD COLUMN credit_days INT DEFAULT 7 AFTER credit_terms");
    }
} catch (Exception $e) {}

// =========================================================================
// 1. LOOKUPS (Customers, Customer Categories, Salespersons, Locations)
// =========================================================================
if ($action === 'get_lookups') {
    try {
        // Customers (COA sub_id under main 120)
        $stmtCust = $pdo->prepare("
            SELECT cl.id, cl.code, cl.name, c.telephone, c.mobile, c.contact_person,
                   COALESCE(c.credit_days, 7) as credit_days, c.credit_terms,
                   c.acc_manager_id, cl.sub_id, c.region_id
            FROM coa_list cl
            LEFT JOIN customers c ON c.coa_list_id = cl.id
            WHERE cl.company_id = ? 
              AND cl.sub_id IN (
                  SELECT id FROM coa_sub WHERE main_id IN (
                      SELECT id FROM coa_main WHERE code = '120'
                  )
              )
            ORDER BY cl.name ASC
        ");
        $stmtCust->execute([$company_id]);
        $customers = $stmtCust->fetchAll(PDO::FETCH_ASSOC);

        // Customer Categories (Sub accounts under 120)
        $stmtCat = $pdo->prepare("
            SELECT id, name, code 
            FROM coa_sub 
            WHERE company_id = ? AND main_id IN (SELECT id FROM coa_main WHERE code = '120')
            ORDER BY name ASC
        ");
        $stmtCat->execute([$company_id]);
        $categories = $stmtCat->fetchAll(PDO::FETCH_ASSOC);

        // Salespersons / Account Managers
        $salespersons = [];
        try {
            $stmtSp = $pdo->prepare("SELECT id, name FROM employees WHERE company_id = ? AND (is_inactive = 0 OR is_inactive IS NULL) ORDER BY name ASC");
            $stmtSp->execute([$company_id]);
            $salespersons = $stmtSp->fetchAll(PDO::FETCH_ASSOC);
        } catch (Exception $e) {}

        // Locations / Branches
        $locations = [];
        try {
            $stmtLoc = $pdo->prepare("SELECT id, name FROM inv_locations WHERE company_id = ? ORDER BY is_default DESC, name ASC");
            $stmtLoc->execute([$company_id]);
            $locations = $stmtLoc->fetchAll(PDO::FETCH_ASSOC);
        } catch (Exception $e) {}

        echo json_encode([
            'status' => 'success',
            'customers' => $customers,
            'categories' => $categories,
            'salespersons' => $salespersons,
            'locations' => $locations
        ]);
    } catch (Exception $e) {
        echo json_encode(['status' => 'error', 'error' => $e->getMessage()]);
    }
    exit;
}

// =========================================================================
// 2. MAIN PAYMENT REMINDER DATA ENGINE
// =========================================================================
if ($action === 'get_reminders') {
    $customer_id = trim($_GET['customer_id'] ?? '');
    $category_id = trim($_GET['category_id'] ?? '');
    $salesperson_id = trim($_GET['salesperson_id'] ?? '');
    $location_id = trim($_GET['location_id'] ?? '');
    $payment_status = trim($_GET['payment_status'] ?? 'all'); // all, pending, paid
    $reminder_status = trim($_GET['reminder_status'] ?? 'all'); // all, overdue, due_today, upcoming, stopped
    $overdue_filter = trim($_GET['overdue_days'] ?? 'all'); // all, 0, 1-7, 8-15, 16-30, 30+

    try {
        $sql = "
            SELECT cl.id, cl.code, cl.name as customer_name,
                   c.contact_person, c.telephone, c.mobile, c.address,
                   COALESCE(c.credit_days, 7) as credit_days, c.credit_terms,
                   c.acc_manager_id, e.name as salesperson_name,
                   cl.sub_id as category_id, cs.name as category_name,
                   c.region_id
            FROM coa_list cl
            LEFT JOIN customers c ON c.coa_list_id = cl.id
            LEFT JOIN employees e ON c.acc_manager_id = e.id
            LEFT JOIN coa_sub cs ON cl.sub_id = cs.id
            WHERE cl.company_id = ?
              AND cl.sub_id IN (
                  SELECT id FROM coa_sub WHERE main_id IN (
                      SELECT id FROM coa_main WHERE code = '120'
                  )
              )
        ";
        $params = [$company_id];

        if (!empty($customer_id)) {
            $sql .= " AND cl.id = ?";
            $params[] = $customer_id;
        }
        if (!empty($category_id)) {
            $sql .= " AND cl.sub_id = ?";
            $params[] = $category_id;
        }
        if (!empty($salesperson_id)) {
            $sql .= " AND c.acc_manager_id = ?";
            $params[] = $salesperson_id;
        }

        $sql .= " ORDER BY cl.name ASC";
        $stmt = $pdo->prepare($sql);
        $stmt->execute($params);
        $customerList = $stmt->fetchAll(PDO::FETCH_ASSOC);

        $today = date('Y-m-d');
        $todayTime = strtotime($today);

        $records = [];
        $summary = [
            'total_receivables' => 0.00,
            'upcoming_amount' => 0.00,
            'upcoming_count' => 0,
            'due_today_amount' => 0.00,
            'due_today_count' => 0,
            'overdue_amount' => 0.00,
            'overdue_count' => 0,
            'partially_paid_amount' => 0.00,
            'partially_paid_count' => 0,
            'total_customers' => 0
        ];

        $bulkTotals = fetchBulkAccountTotals($pdo, $company_id, null, null);

        // Bulk-fetch latest debit dates & receipt transactions for all customers in 7 fast queries (eliminates N+1 loop)
        $latestDebitDates = [];
        $creditTxsByCustomer = [];
        $recordBulkTx = function($sqlBulk, $paramsBulk) use ($pdo, &$latestDebitDates, &$creditTxsByCustomer) {
            try {
                $st = $pdo->prepare($sqlBulk);
                $st->execute($paramsBulk);
                while ($r = $st->fetch(PDO::FETCH_ASSOC)) {
                    $cid = intval($r['coa_id']);
                    if ($cid <= 0 || empty($r['tx_date'])) continue;
                    $d = floatval($r['debit'] ?? 0);
                    $c = floatval($r['credit'] ?? 0);
                    $dt = $r['tx_date'];
                    if ($d > 0) {
                        if (!isset($latestDebitDates[$cid]) || strtotime($dt) > strtotime($latestDebitDates[$cid])) {
                            $latestDebitDates[$cid] = $dt;
                        }
                    }
                    if ($c > 0) {
                        $creditTxsByCustomer[$cid][] = ['date' => $dt, 'amount' => $c];
                    }
                }
            } catch (Exception $e) {}
        };

        $recordBulkTx(
            "SELECT i.coa_id, v.voucher_date as tx_date, i.debit, i.credit
             FROM general_journal_voucher_items i
             JOIN general_journal_vouchers v ON v.id = i.voucher_id
             WHERE v.company_id = ? AND v.is_cancelled = 0 AND v.is_posted = 1",
            [$company_id]
        );
        $recordBulkTx(
            "SELECT customer_coa_id as coa_id, invoice_date as tx_date, net_total as debit,
                    (CASE WHEN (amount_received > 0 OR invoice_type = 'POS') THEN COALESCE(NULLIF(amount_received, 0), net_total) ELSE 0 END) as credit
             FROM sale_invoices
             WHERE company_id = ? AND customer_coa_id > 0 AND is_cancelled = 0 AND (is_posted = 1 OR invoice_type = 'POS')",
            [$company_id]
        );
        $recordBulkTx(
            "SELECT customer_coa_id as coa_id, return_date as tx_date,
                    (CASE WHEN amount_paid > 0 THEN amount_paid ELSE 0 END) as debit, net_total as credit
             FROM sale_returns
             WHERE company_id = ? AND customer_coa_id > 0 AND is_cancelled = 0 AND is_posted = 1",
            [$company_id]
        );
        $recordBulkTx(
            "SELECT (CASE WHEN cr.receipt_type = 'Customer' THEN cr.received_from_coa_id ELSE cri.coa_id END) as coa_id,
                    cr.receipt_date as tx_date,
                    (CASE WHEN cri.total_credited < 0 THEN ABS(cri.total_credited) ELSE 0 END) as debit,
                    (CASE WHEN cri.total_credited >= 0 THEN cri.total_credited ELSE 0 END) as credit
             FROM cash_receipts cr
             JOIN cash_receipt_items cri ON cr.id = cri.receipt_id
             WHERE cr.company_id = ? AND cr.is_cancelled = 0 AND cr.is_posted = 1",
            [$company_id]
        );
        $recordBulkTx(
            "SELECT (CASE WHEN br.receipt_type = 'Customer' THEN br.received_from_coa_id ELSE bri.coa_id END) as coa_id,
                    br.receipt_date as tx_date,
                    (CASE WHEN bri.total_credited < 0 THEN ABS(bri.total_credited) ELSE 0 END) as debit,
                    (CASE WHEN bri.total_credited >= 0 THEN bri.total_credited ELSE 0 END) as credit
             FROM bank_receipts br
             JOIN bank_receipt_items bri ON br.id = bri.receipt_id
             WHERE br.company_id = ? AND br.is_cancelled = 0 AND br.is_posted = 1",
            [$company_id]
        );
        $recordBulkTx(
            "SELECT (CASE WHEN cp.payment_type = 'Vendor' THEN cp.paid_to_coa_id ELSE cpi.coa_id END) as coa_id,
                    cp.payment_date as tx_date,
                    (CASE WHEN cpi.total_debited >= 0 THEN cpi.total_debited ELSE 0 END) as debit,
                    (CASE WHEN cpi.total_debited < 0 THEN ABS(cpi.total_debited) ELSE 0 END) as credit
             FROM cash_payments cp
             JOIN cash_payment_items cpi ON cp.id = cpi.payment_id
             WHERE cp.company_id = ? AND cp.is_cancelled = 0 AND cp.is_posted = 1",
            [$company_id]
        );
        $recordBulkTx(
            "SELECT (CASE WHEN bp.payment_type = 'Vendor' THEN bp.paid_to_coa_id ELSE bpi.coa_id END) as coa_id,
                    bp.payment_date as tx_date,
                    (CASE WHEN bpi.total_debited >= 0 THEN bpi.total_debited ELSE 0 END) as debit,
                    (CASE WHEN bpi.total_debited < 0 THEN ABS(bpi.total_debited) ELSE 0 END) as credit
             FROM bank_payments bp
             JOIN bank_payment_items bpi ON bp.id = bpi.payment_id
             WHERE bp.company_id = ? AND bp.is_cancelled = 0 AND bp.is_posted = 1",
            [$company_id]
        );

        // Bulk-fetch latest follow-up per customer in 1 query
        $followUpsByCustomer = [];
        try {
            $stFu = $pdo->prepare("
                SELECT f.customer_coa_id, f.event_type, f.promised_date, f.status, f.remarks
                FROM customer_follow_ups f
                INNER JOIN (
                    SELECT customer_coa_id, MAX(id) as max_id
                    FROM customer_follow_ups
                    WHERE company_id = ?
                    GROUP BY customer_coa_id
                ) m ON f.id = m.max_id
            ");
            $stFu->execute([$company_id]);
            while ($fu = $stFu->fetch(PDO::FETCH_ASSOC)) {
                $followUpsByCustomer[intval($fu['customer_coa_id'])] = [
                    'event_type' => $fu['event_type'],
                    'promised_date' => $fu['promised_date'],
                    'status' => $fu['status'],
                    'remarks' => $fu['remarks']
                ];
            }
        } catch (Exception $exFu) {}

        foreach ($customerList as $cust) {
            $coaId = intval($cust['id']);
            $accTotals = $bulkTotals[$coaId] ?? ['ob' => 0.0, 'debit' => 0.0, 'credit' => 0.0];
            $netBalance = floatval($accTotals['ob']) + floatval($accTotals['debit']) - floatval($accTotals['credit']);
            if ($netBalance <= 0) {
                continue;
            }

            // Parse credit days (item master / customer master-configured)
            $creditDays = intval($cust['credit_days'] ?? 0);
            if ($creditDays <= 0 && !empty($cust['credit_terms'])) {
                preg_match('/\d+/', $cust['credit_terms'], $matches);
                if (!empty($matches[0])) {
                    $creditDays = intval($matches[0]);
                }
            }
            if ($creditDays <= 0) {
                // If CASH, 0 or 7 default
                $creditDays = (strtoupper(trim($cust['credit_terms'] ?? '')) === 'CASH') ? 0 : 7;
            }

            $latestDebitDate = $latestDebitDates[$coaId] ?? null;
            $receiptTransactions = $creditTxsByCustomer[$coaId] ?? [];

            // Cycle start date: Date of the transaction that initiated the outstanding cycle
            $cycleStartDate = $latestDebitDate ?: $today;
            
            // Calculate Due Date based on Customer's configured Credit Days
            $dueTimestamp = strtotime("+$creditDays days", strtotime($cycleStartDate));
            $dueDateStr = date('Y-m-d', $dueTimestamp);

            // Check for qualifying payment during the current reminder cycle
            // (Any payment received on or after cycle start date or within the period)
            $qualifyingPaidAmount = 0.00;
            $hasQualifyingPayment = false;
            $cycleStartTs = strtotime($cycleStartDate);

            foreach ($receiptTransactions as $rTx) {
                if (strtotime($rTx['date']) >= $cycleStartTs) {
                    $qualifyingPaidAmount += $rTx['amount'];
                    if ($rTx['amount'] > 0) {
                        $hasQualifyingPayment = true;
                    }
                }
            }

            // Customer total balance before this cycle's payments
            $totalBalance = $netBalance + $qualifyingPaidAmount;
            $outstanding = $netBalance;

            // Determine Overdue Days and Reminder Status
            $diffSeconds = $todayTime - $dueTimestamp;
            $overdueDaysVal = intval(round($diffSeconds / 86400));

            $statusText = 'Upcoming';
            $statusCode = 'upcoming'; // blue
            $overdueDisplay = '-';

            if ($hasQualifyingPayment) {
                // Rule: Any valid payment during configured period is sufficient to STOP reminder cycle
                $statusText = 'Payment Received – Stopped';
                $statusCode = 'stopped'; // green
                $overdueDisplay = '-';
            } elseif ($overdueDaysVal < 0) {
                $statusText = 'Upcoming';
                $statusCode = 'upcoming'; // blue
                $overdueDisplay = '-';
            } elseif ($overdueDaysVal == 0) {
                $statusText = 'Due Today';
                $statusCode = 'due_today'; // yellow / orange
                $overdueDisplay = '0';
            } else {
                $statusText = 'Overdue – Pending';
                $statusCode = 'overdue'; // red
                $overdueDisplay = (string)$overdueDaysVal;
            }

            // Check if reminder was marked as Sent in follow-up
            $lastFollow = $followUpsByCustomer[$coaId] ?? null;

            // Filter by Payment Status
            if ($payment_status === 'paid' && !$hasQualifyingPayment) continue;
            if ($payment_status === 'pending' && $hasQualifyingPayment) continue;

            // Filter by Reminder Status
            if ($reminder_status === 'overdue' && $statusCode !== 'overdue') continue;
            if ($reminder_status === 'due_today' && $statusCode !== 'due_today') continue;
            if ($reminder_status === 'upcoming' && $statusCode !== 'upcoming') continue;
            if ($reminder_status === 'stopped' && $statusCode !== 'stopped') continue;

            // Filter by Overdue Days
            if ($overdue_filter === '0' && ($statusCode !== 'due_today' || $overdueDaysVal !== 0)) continue;
            if ($overdue_filter === '1-7' && ($overdueDaysVal < 1 || $overdueDaysVal > 7)) continue;
            if ($overdue_filter === '8-15' && ($overdueDaysVal < 8 || $overdueDaysVal > 15)) continue;
            if ($overdue_filter === '16-30' && ($overdueDaysVal < 16 || $overdueDaysVal > 30)) continue;
            if ($overdue_filter === '30+' && $overdueDaysVal < 31) continue;

            // Aggregate Summary Figures
            $summary['total_receivables'] += $outstanding;
            $summary['total_customers']++;

            if ($statusCode === 'upcoming') {
                $summary['upcoming_amount'] += $outstanding;
                $summary['upcoming_count']++;
            } elseif ($statusCode === 'due_today') {
                $summary['due_today_amount'] += $outstanding;
                $summary['due_today_count']++;
            } elseif ($statusCode === 'overdue') {
                $summary['overdue_amount'] += $outstanding;
                $summary['overdue_count']++;
            }

            if ($qualifyingPaidAmount > 0 && $outstanding > 0) {
                $summary['partially_paid_amount'] += $qualifyingPaidAmount;
                $summary['partially_paid_count']++;
            }

            $contact = $cust['mobile'] ?: ($cust['telephone'] ?: '');

            $records[] = [
                'customer_id' => $coaId,
                'customer_code' => $cust['code'],
                'customer_name' => $cust['customer_name'],
                'contact_no' => $contact,
                'address' => $cust['address'] ?? '',
                'credit_days' => $creditDays,
                'cycle_start_date' => $cycleStartDate,
                'due_date' => $dueDateStr,
                'due_date_formatted' => date('d-M-Y', $dueTimestamp),
                'total_balance' => round($totalBalance, 2),
                'paid_amount' => round($qualifyingPaidAmount, 2),
                'outstanding' => round($outstanding, 2),
                'overdue_days' => $overdueDisplay,
                'overdue_days_num' => $overdueDaysVal,
                'status_text' => $statusText,
                'status_code' => $statusCode,
                'last_follow' => $lastFollow
            ];
        }

        echo json_encode([
            'status' => 'success',
            'records' => $records,
            'summary' => $summary
        ]);
    } catch (Exception $e) {
        echo json_encode(['status' => 'error', 'error' => $e->getMessage()]);
    }
    exit;
}

// =========================================================================
// 3. RECORD FOLLOW-UP / LOG REMINDER
// =========================================================================
if ($action === 'save_follow_up') {
    $data = json_decode(file_get_contents('php://input'), true) ?: $_POST;
    $customer_coa_id = intval($data['customer_coa_id'] ?? 0);

    if (!$customer_coa_id) {
        echo json_encode(['status' => 'error', 'error' => 'Customer is required']);
        exit;
    }

    $eventType = trim($data['event_type'] ?? 'Payment Reminder');
    $promisedDate = !empty($data['promised_date']) ? $data['promised_date'] : null;
    $promisedAmount = floatval($data['promised_amount'] ?? 0);
    $responseType = trim($data['response_type'] ?? '');
    $remarks = trim($data['remarks'] ?? '');
    $nextDate = !empty($data['next_follow_up_date']) ? $data['next_follow_up_date'] : null;
    $followStatus = trim($data['status'] ?? 'Pending');

    try {
        $stmtMax = $pdo->prepare("SELECT COALESCE(MAX(serial_no), 0) + 1 FROM customer_follow_ups WHERE company_id = ?");
        $stmtMax->execute([$company_id]);
        $sNo = $stmtMax->fetchColumn();

        $stmtIns = $pdo->prepare("
            INSERT INTO customer_follow_ups (
                company_id, serial_no, date, event_type, customer_coa_id,
                promised_date, promised_amount, response_type, remarks,
                next_follow_up_date, status
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ");
        $stmtIns->execute([
            $company_id, $sNo, date('Y-m-d'), $eventType, $customer_coa_id,
            $promisedDate, $promisedAmount, $responseType, $remarks,
            $nextDate, $followStatus
        ]);

        echo json_encode(['status' => 'success', 'message' => 'Follow-up recorded successfully']);
    } catch (Exception $e) {
        echo json_encode(['status' => 'error', 'error' => $e->getMessage()]);
    }
    exit;
}

echo json_encode(['status' => 'error', 'error' => 'Invalid action']);


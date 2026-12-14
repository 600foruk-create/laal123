<?php
header('Content-Type: application/json');
require_once 'db_config.php';

$action = $_GET['action'] ?? $_POST['action'] ?? '';
$company_id = intval($_GET['company_id'] ?? ($_POST['company_id'] ?? 1));

function fetchBulkTrialBalanceTotals($pdo, $company_id, $from_date, $to_date) {
    $totals = [];
    $add = function($coaId, $obNet, $pd, $pc) use (&$totals) {
        $id = intval($coaId);
        if ($id <= 0) return;
        if (!isset($totals[$id])) {
            $totals[$id] = ['ob' => 0.0, 'debit' => 0.0, 'credit' => 0.0];
        }
        $totals[$id]['ob'] += floatval($obNet);
        $totals[$id]['debit'] += floatval($pd);
        $totals[$id]['credit'] += floatval($pc);
    };

    $codeToId = [];
    try {
        $cStmt = $pdo->prepare("SELECT id, code FROM coa_list WHERE company_id = ?");
        $cStmt->execute([$company_id]);
        foreach ($cStmt->fetchAll(PDO::FETCH_ASSOC) as $cr) {
            $codeToId[trim((string)$cr['code'])] = intval($cr['id']);
        }
    } catch (\Throwable $e) {}

    $cashId    = $codeToId['10001001'] ?? 0;
    $whtRecvId = $codeToId['14001001'] ?? 0;
    $staxId    = $codeToId['22001002'] ?? 0;
    $ftaxId    = $codeToId['22001003'] ?? 0;
    $whtPayId  = $codeToId['22001004'] ?? 0;
    $saleFrId  = $codeToId['60001001'] ?? 0;
    $purFrId   = $codeToId['50001004'] ?? 0;

    $hasFrom = !empty($from_date);
    $hasTo   = !empty($to_date);

    $run = function($coaExpr, $dateCol, $debExpr, $credExpr, $fromJoinWhere, $baseParams = []) use ($pdo, $add, $hasFrom, $hasTo, $from_date, $to_date) {
        $params = [];
        if ($hasFrom) {
            $select = "$coaExpr as coa_id,
                COALESCE(SUM(CASE WHEN ($dateCol IS NULL OR $dateCol < ?) THEN ($debExpr) - ($credExpr) ELSE 0 END), 0) as ob_net,
                COALESCE(SUM(CASE WHEN ($dateCol IS NOT NULL AND $dateCol >= ?) THEN ($debExpr) ELSE 0 END), 0) as pd,
                COALESCE(SUM(CASE WHEN ($dateCol IS NOT NULL AND $dateCol >= ?) THEN ($credExpr) ELSE 0 END), 0) as pc";
            $params[] = $from_date;
            $params[] = $from_date;
            $params[] = $from_date;
        } else {
            $select = "$coaExpr as coa_id, 0 as ob_net, COALESCE(SUM($debExpr), 0) as pd, COALESCE(SUM($credExpr), 0) as pc";
        }
        $params = array_merge($params, $baseParams);
        $toClause = '';
        if ($hasTo) {
            $toClause = " AND ($dateCol IS NULL OR $dateCol <= ?)";
            $params[] = $to_date;
        }
        $sql = "SELECT $select $fromJoinWhere $toClause GROUP BY $coaExpr";
        try {
            $st = $pdo->prepare($sql);
            $st->execute($params);
            foreach ($st->fetchAll(PDO::FETCH_ASSOC) as $r) {
                $add($r['coa_id'] ?? 0, $r['ob_net'] ?? 0, $r['pd'] ?? 0, $r['pc'] ?? 0);
            }
        } catch (\Throwable $e) {
            error_log("TB bulk query skipped: " . $e->getMessage());
        }
    };

    // 1. Initial Opening Balances
    try {
        $stOB = $pdo->prepare("SELECT coa_id, COALESCE(SUM(debit),0) - COALESCE(SUM(credit),0) as ob_net FROM coa_opening_balances WHERE company_id = ? GROUP BY coa_id");
        $stOB->execute([$company_id]);
        foreach ($stOB->fetchAll(PDO::FETCH_ASSOC) as $r) {
            $add($r['coa_id'] ?? 0, $r['ob_net'] ?? 0, 0, 0);
        }
    } catch (\Throwable $e) {}

    // 2. General Journal Vouchers
    $run("i.coa_id", "v.voucher_date", "i.debit", "i.credit",
        "FROM general_journal_voucher_items i JOIN general_journal_vouchers v ON i.voucher_id = v.id WHERE v.company_id = ? AND v.is_cancelled = 0 AND v.is_posted = 1",
        [$company_id]);

    // 3. Sale Invoices (Customer Debit)
    $run("customer_coa_id", "invoice_date", "net_total", "0",
        "FROM sale_invoices WHERE company_id = ? AND is_cancelled = 0 AND (is_posted = 1 OR invoice_type = 'POS')",
        [$company_id]);

    // 4. Sale Returns (Customer Credit & Amount Paid Debit)
    $run("customer_coa_id", "return_date", "amount_paid", "net_total",
        "FROM sale_returns WHERE company_id = ? AND is_cancelled = 0 AND is_posted = 1",
        [$company_id]);

    // 5. Purchase Invoices (Vendor Credit)
    $run("vendor_coa_id", "invoice_date", "0", "net_total",
        "FROM purchase_invoices WHERE company_id = ? AND is_cancelled = 0 AND is_posted = 1",
        [$company_id]);

    // 6. Purchase Returns (Vendor Debit & Amount Received Credit)
    $run("vendor_coa_id", "return_date", "net_total", "amount_received",
        "FROM purchase_returns WHERE company_id = ? AND is_cancelled = 0 AND is_posted = 1",
        [$company_id]);

    // 7. Material Issue Notes (Debit & Credit)
    $run("debit_account_id", "issue_date", "total_amount", "0",
        "FROM material_issue_notes WHERE company_id = ? AND is_cancelled = 0 AND is_posted = 1",
        [$company_id]);
    $run("credit_account_id", "issue_date", "0", "total_amount",
        "FROM material_issue_notes WHERE company_id = ? AND is_cancelled = 0 AND is_posted = 1",
        [$company_id]);

    // 8. Cash Payments
    $run("cp.cash_account_coa_id", "cp.payment_date",
        "CASE WHEN cpi.total_debited < 0 THEN ABS(cpi.total_debited) ELSE 0 END",
        "CASE WHEN cpi.total_debited >= 0 THEN cpi.total_debited ELSE 0 END",
        "FROM cash_payments cp JOIN cash_payment_items cpi ON cp.id = cpi.payment_id WHERE cp.company_id = ? AND cp.is_cancelled = 0 AND cp.is_posted = 1",
        [$company_id]);
    $run("(CASE WHEN cp.payment_type = 'Vendor' THEN cp.paid_to_coa_id ELSE cpi.coa_id END)", "cp.payment_date",
        "CASE WHEN cpi.total_debited >= 0 THEN cpi.total_debited ELSE 0 END",
        "CASE WHEN cpi.total_debited < 0 THEN ABS(cpi.total_debited) ELSE 0 END",
        "FROM cash_payments cp JOIN cash_payment_items cpi ON cp.id = cpi.payment_id WHERE cp.company_id = ? AND cp.is_cancelled = 0 AND cp.is_posted = 1",
        [$company_id]);

    // 9. Bank Payments (per-voucher consolidated credit to bank, itemized debit to vendor/petty)
    $run("bp.cash_account_coa_id", "bp.payment_date",
        "CASE WHEN bpi.total_debited < 0 THEN ABS(bpi.total_debited) ELSE 0 END",
        "CASE WHEN bpi.total_debited >= 0 THEN bpi.total_debited ELSE 0 END",
        "FROM bank_payments bp JOIN bank_payment_items bpi ON bp.id = bpi.payment_id WHERE bp.company_id = ? AND bp.is_cancelled = 0 AND bp.is_posted = 1",
        [$company_id]);
    $run("(CASE WHEN bp.payment_type = 'Vendor' THEN bp.paid_to_coa_id ELSE bpi.coa_id END)", "bp.payment_date",
        "CASE WHEN bpi.total_debited >= 0 THEN bpi.total_debited ELSE 0 END",
        "CASE WHEN bpi.total_debited < 0 THEN ABS(bpi.total_debited) ELSE 0 END",
        "FROM bank_payments bp JOIN bank_payment_items bpi ON bp.id = bpi.payment_id WHERE bp.company_id = ? AND bp.is_cancelled = 0 AND bp.is_posted = 1",
        [$company_id]);

    // 10. Cash Receipts
    $run("cr.cash_account_coa_id", "cr.receipt_date",
        "CASE WHEN cri.total_credited >= 0 THEN cri.total_credited ELSE 0 END",
        "CASE WHEN cri.total_credited < 0 THEN ABS(cri.total_credited) ELSE 0 END",
        "FROM cash_receipts cr JOIN cash_receipt_items cri ON cr.id = cri.receipt_id WHERE cr.company_id = ? AND cr.is_cancelled = 0 AND cr.is_posted = 1",
        [$company_id]);
    $run("(CASE WHEN cr.receipt_type = 'Customer' THEN cr.received_from_coa_id ELSE cri.coa_id END)", "cr.receipt_date",
        "CASE WHEN cri.total_credited < 0 THEN ABS(cri.total_credited) ELSE 0 END",
        "CASE WHEN cri.total_credited >= 0 THEN cri.total_credited ELSE 0 END",
        "FROM cash_receipts cr JOIN cash_receipt_items cri ON cr.id = cri.receipt_id WHERE cr.company_id = ? AND cr.is_cancelled = 0 AND cr.is_posted = 1",
        [$company_id]);

    // 11. Bank Receipts
    $run("br.bank_account_coa_id", "br.receipt_date",
        "CASE WHEN bri.received_amount >= 0 THEN bri.received_amount ELSE 0 END",
        "CASE WHEN bri.received_amount < 0 THEN ABS(bri.received_amount) ELSE 0 END",
        "FROM bank_receipts br JOIN bank_receipt_items bri ON br.id = bri.receipt_id WHERE br.company_id = ? AND br.is_cancelled = 0 AND br.is_posted = 1",
        [$company_id]);
    if ($whtRecvId > 0) {
        $run("$whtRecvId", "br.receipt_date",
            "CASE WHEN bri.wht_amount >= 0 THEN bri.wht_amount ELSE 0 END",
            "CASE WHEN bri.wht_amount < 0 THEN ABS(bri.wht_amount) ELSE 0 END",
            "FROM bank_receipts br JOIN bank_receipt_items bri ON br.id = bri.receipt_id WHERE br.company_id = ? AND bri.wht_amount > 0 AND br.is_cancelled = 0 AND br.is_posted = 1",
            [$company_id]);
    }
    $run("(CASE WHEN br.receipt_type = 'Customer' THEN br.received_from_coa_id ELSE bri.coa_id END)", "br.receipt_date",
        "CASE WHEN bri.total_credited < 0 THEN ABS(bri.total_credited) ELSE 0 END",
        "CASE WHEN bri.total_credited >= 0 THEN bri.total_credited ELSE 0 END",
        "FROM bank_receipts br JOIN bank_receipt_items bri ON br.id = bri.receipt_id WHERE br.company_id = ? AND br.is_cancelled = 0 AND br.is_posted = 1",
        [$company_id]);

    // 12. Sale Invoices (Income Account Credit)
    $run("cl.id", "i.invoice_date", "0",
        "(i.net_total - i.carriage_freight - COALESCE(t.st + t.ft, 0) - i.customer_tax_amount)",
        "FROM sale_invoices i
         INNER JOIN coa_list cl ON cl.code = COALESCE(NULLIF(i.income_account, ''), '40001001') AND cl.company_id = i.company_id
         LEFT JOIN (SELECT invoice_id, SUM(sales_tax_amount) as st, SUM(further_tax_amount) as ft FROM sale_invoice_items GROUP BY invoice_id) t ON t.invoice_id = i.id
         WHERE i.company_id = ? AND i.is_cancelled = 0 AND (i.is_posted = 1 OR i.invoice_type = 'POS')",
        [$company_id]);

    // 13. Sale Invoices (WHT 22001004 & Carriage 60001001 & Cash Received 10001001 & Customer Credit)
    if ($whtPayId > 0) {
        $run("$whtPayId", "invoice_date", "0", "customer_tax_amount",
            "FROM sale_invoices WHERE company_id = ? AND customer_tax_amount > 0 AND is_cancelled = 0 AND (is_posted = 1 OR invoice_type = 'POS')",
            [$company_id]);
    }
    if ($saleFrId > 0) {
        $run("$saleFrId", "invoice_date", "0", "carriage_freight",
            "FROM sale_invoices WHERE company_id = ? AND carriage_freight > 0 AND is_cancelled = 0 AND (is_posted = 1 OR invoice_type = 'POS')",
            [$company_id]);
    }
    if ($cashId > 0) {
        $run("$cashId", "invoice_date", "COALESCE(NULLIF(amount_received, 0), net_total)", "0",
            "FROM sale_invoices WHERE company_id = ? AND (amount_received > 0 OR invoice_type = 'POS') AND is_cancelled = 0 AND (is_posted = 1 OR invoice_type = 'POS')",
            [$company_id]);
    }
    $run("customer_coa_id", "invoice_date", "0", "COALESCE(NULLIF(amount_received, 0), net_total)",
        "FROM sale_invoices WHERE company_id = ? AND (amount_received > 0 OR invoice_type = 'POS') AND is_cancelled = 0 AND (is_posted = 1 OR invoice_type = 'POS')",
        [$company_id]);

    // 14. Sale Returns (Income Debit, Carriage 60001001 Debit, Cash 10001001 Credit)
    $run("cl.id", "r.return_date",
        "(r.net_total - r.carriage_freight - COALESCE(t.st + t.ft, 0))", "0",
        "FROM sale_returns r
         INNER JOIN coa_list cl ON cl.code = r.income_account AND cl.company_id = r.company_id
         LEFT JOIN (SELECT return_id, SUM(sales_tax_amount) as st, SUM(further_tax_amount) as ft FROM sale_return_items GROUP BY return_id) t ON t.return_id = r.id
         WHERE r.company_id = ? AND r.is_cancelled = 0 AND r.is_posted = 1",
        [$company_id]);
    if ($saleFrId > 0) {
        $run("$saleFrId", "return_date", "carriage_freight", "0",
            "FROM sale_returns WHERE company_id = ? AND is_cancelled = 0 AND is_posted = 1 AND carriage_freight > 0",
            [$company_id]);
    }
    if ($cashId > 0) {
        $run("$cashId", "return_date", "0", "amount_paid",
            "FROM sale_returns WHERE company_id = ? AND is_cancelled = 0 AND is_posted = 1 AND amount_paid > 0",
            [$company_id]);
    }

    // 15. Purchase Invoices (Expense Debit, Carriage 50001004 Debit, Cash 10001001 Credit, Vendor Debit)
    $run("cl.id", "i.invoice_date",
        "(i.net_total - i.carriage_freight - COALESCE(t.st + t.ft, 0))", "0",
        "FROM purchase_invoices i
         INNER JOIN coa_list cl ON cl.code = i.expense_account AND cl.company_id = i.company_id
         LEFT JOIN (SELECT invoice_id, SUM(sales_tax_amount) as st, SUM(further_tax_amount) as ft FROM purchase_invoice_items GROUP BY invoice_id) t ON t.invoice_id = i.id
         WHERE i.company_id = ? AND i.is_cancelled = 0 AND i.is_posted = 1",
        [$company_id]);
    if ($purFrId > 0) {
        $run("$purFrId", "invoice_date", "carriage_freight", "0",
            "FROM purchase_invoices WHERE company_id = ? AND carriage_freight > 0 AND is_cancelled = 0 AND is_posted = 1",
            [$company_id]);
    }
    if ($cashId > 0) {
        $run("$cashId", "invoice_date", "0", "amount_paid",
            "FROM purchase_invoices WHERE company_id = ? AND amount_paid > 0 AND is_cancelled = 0 AND is_posted = 1",
            [$company_id]);
    }
    $run("vendor_coa_id", "invoice_date", "amount_paid", "0",
        "FROM purchase_invoices WHERE company_id = ? AND amount_paid > 0 AND is_cancelled = 0 AND is_posted = 1",
        [$company_id]);

    // 16. Purchase Returns (Expense Credit)
    $run("cl.id", "r.return_date", "0",
        "(r.net_total - r.carriage_freight - COALESCE(t.st + t.ft, 0))",
        "FROM purchase_returns r
         INNER JOIN coa_list cl ON cl.code = r.expense_account AND cl.company_id = r.company_id
         LEFT JOIN (SELECT return_id, SUM(sales_tax_amount) as st, SUM(further_tax_amount) as ft FROM purchase_return_items GROUP BY return_id) t ON t.return_id = r.id
         WHERE r.company_id = ? AND r.is_cancelled = 0 AND r.is_posted = 1",
        [$company_id]);

    // 17. Sales Tax (22001002) & Further Tax (22001003)
    if ($staxId > 0) {
        $run("$staxId", "i.invoice_date", "0", "t.st",
            "FROM sale_invoices i JOIN (SELECT invoice_id, SUM(sales_tax_amount) as st FROM sale_invoice_items GROUP BY invoice_id HAVING st > 0) t ON t.invoice_id = i.id WHERE i.company_id = ? AND i.is_cancelled = 0 AND (i.is_posted = 1 OR i.invoice_type = 'POS')",
            [$company_id]);
        $run("$staxId", "r.return_date", "t.st", "0",
            "FROM sale_returns r JOIN (SELECT return_id, SUM(sales_tax_amount) as st FROM sale_return_items GROUP BY return_id HAVING st > 0) t ON t.return_id = r.id WHERE r.company_id = ? AND r.is_cancelled = 0 AND r.is_posted = 1",
            [$company_id]);
        $run("$staxId", "i.invoice_date", "t.st", "0",
            "FROM purchase_invoices i JOIN (SELECT invoice_id, SUM(sales_tax_amount) as st FROM purchase_invoice_items GROUP BY invoice_id HAVING st > 0) t ON t.invoice_id = i.id WHERE i.company_id = ? AND i.is_cancelled = 0 AND i.is_posted = 1",
            [$company_id]);
        $run("$staxId", "r.return_date", "0", "t.st",
            "FROM purchase_returns r JOIN (SELECT return_id, SUM(sales_tax_amount) as st FROM purchase_return_items GROUP BY return_id HAVING st > 0) t ON t.return_id = r.id WHERE r.company_id = ? AND r.is_cancelled = 0 AND r.is_posted = 1",
            [$company_id]);
    }
    if ($ftaxId > 0) {
        $run("$ftaxId", "i.invoice_date", "0", "t.ft",
            "FROM sale_invoices i JOIN (SELECT invoice_id, SUM(further_tax_amount) as ft FROM sale_invoice_items GROUP BY invoice_id HAVING ft > 0) t ON t.invoice_id = i.id WHERE i.company_id = ? AND i.is_cancelled = 0 AND (i.is_posted = 1 OR i.invoice_type = 'POS')",
            [$company_id]);
        $run("$ftaxId", "r.return_date", "t.ft", "0",
            "FROM sale_returns r JOIN (SELECT return_id, SUM(further_tax_amount) as ft FROM sale_return_items GROUP BY return_id HAVING ft > 0) t ON t.return_id = r.id WHERE r.company_id = ? AND r.is_cancelled = 0 AND r.is_posted = 1",
            [$company_id]);
        $run("$ftaxId", "i.invoice_date", "t.ft", "0",
            "FROM purchase_invoices i JOIN (SELECT invoice_id, SUM(further_tax_amount) as ft FROM purchase_invoice_items GROUP BY invoice_id HAVING ft > 0) t ON t.invoice_id = i.id WHERE i.company_id = ? AND i.is_cancelled = 0 AND i.is_posted = 1",
            [$company_id]);
        $run("$ftaxId", "r.return_date", "0", "t.ft",
            "FROM purchase_returns r JOIN (SELECT return_id, SUM(further_tax_amount) as ft FROM purchase_return_items GROUP BY return_id HAVING ft > 0) t ON t.return_id = r.id WHERE r.company_id = ? AND r.is_cancelled = 0 AND r.is_posted = 1",
            [$company_id]);
    }

    return $totals;
}

if ($_SERVER['REQUEST_METHOD'] === 'GET' && $action === 'get_balances') {
    $from_date = $_GET['from_date'] ?? null;
    $to_date = $_GET['to_date'] ?? null;
    
    $filter_type = $_GET['filter_type'] ?? 'all'; // all, main, range
    $main_id = $_GET['main_id'] ?? null;
    $sub_id = $_GET['sub_id'] ?? null;
    $range_from = $_GET['range_from'] ?? null;
    $range_to = $_GET['range_to'] ?? null;

    $sql = "SELECT cl.id, cl.code, cl.name FROM coa_list cl ";
    if ($filter_type === 'main') {
        $sql .= "INNER JOIN coa_sub cs ON cl.sub_id = cs.id ";
    }
    $sql .= "WHERE (cl.company_id = ? OR cl.company_id = 0 OR cl.company_id IS NULL)";
    
    $params = [$company_id];

    if ($filter_type === 'main') {
        if ($main_id) {
            $sql .= " AND cs.main_id = ?";
            $params[] = $main_id;
        }
        if ($sub_id) {
            $sql .= " AND cl.sub_id = ?";
            $params[] = $sub_id;
        }
    } else if ($filter_type === 'range') {
        if ($range_from && $range_to) {
            $sql .= " AND cl.code BETWEEN ? AND ?";
            $params[] = $range_from;
            $params[] = $range_to;
        }
    }

    $sql .= " ORDER BY code ASC";
    
    try {
        $stmt = $pdo->prepare($sql);
        $stmt->execute($params);
        $accounts = $stmt->fetchAll(PDO::FETCH_ASSOC);

        $bulkTotals = fetchBulkTrialBalanceTotals($pdo, $company_id, $from_date, $to_date);
        $show_zero = isset($_GET['show_zero']) && $_GET['show_zero'] == '1';
        $results = [];

        foreach ($accounts as $acc) {
            $accTotals = $bulkTotals[intval($acc['id'])] ?? ['ob' => 0.0, 'debit' => 0.0, 'credit' => 0.0];
            $opening_balance = $accTotals['ob'];
            $debit = $accTotals['debit'];
            $credit = $accTotals['credit'];
            $closing_balance = $opening_balance + $debit - $credit;
            
            $ob_status = $opening_balance < 0 ? 'Credit' : 'Debit';
            $cb_status = $closing_balance < 0 ? 'Credit' : 'Debit';

            if ($show_zero || abs($opening_balance) > 0 || $debit > 0 || $credit > 0) {
                $results[] = [
                    'account_id' => $acc['id'],
                    'account_code' => $acc['code'],
                    'account_name' => $acc['name'],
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

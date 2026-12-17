<?php
require_once 'db_config.php';

header('Content-Type: application/json');

$action = $_GET['action'] ?? '';
$company_id = $_GET['company_id'] ?? 1;

if ($action === 'get_items') {
    try {
        $stmt = $pdo->prepare("SELECT id, code, name FROM inv_items WHERE company_id = ? AND (is_inactive = 0 OR is_inactive IS NULL) ORDER BY name");
        $stmt->execute([$company_id]);
        echo json_encode($stmt->fetchAll(PDO::FETCH_ASSOC));
        exit;
    } catch (PDOException $e) {
        echo json_encode(['error' => $e->getMessage()]);
        exit;
    }
} elseif ($action === 'get_report_data') {
    try {
        $item_code = $_GET['item_code'] ?? '';
        $vendor_code = $_GET['vendor_code'] ?? '';
        $employee_id = $_GET['employee_id'] ?? '';
        $date_from = $_GET['date_from'] ?? '';
        $date_to = $_GET['date_to'] ?? '';

        $query = "
            SELECT
                pi.id as invoice_id,
                pi.serial_no as invoice_no,
                DATE_FORMAT(pi.invoice_date, '%d-%b-%y') as date,
                COALESCE(cl.name, pi.vendor_name, '') as vendor_name,
                COALESCE(pii.pieces, 0) as pieces,
                COALESCE(itm.qty_per_piece, 0) as qty_per_piece,
                COALESCE(pii.quantity, 0) as quantity,
                COALESCE(NULLIF(pii.unit, ''), itm.unit, '') as unit,
                COALESCE(pii.rate, 0) as rate,
                (COALESCE(pii.quantity, 0) * COALESCE(pii.rate, 0)) as gross_amount,
                COALESCE(pii.discount_amount, 0) as discount,
                COALESCE(pii.net_amount, 0) as amt_excl_tax,
                COALESCE(pii.sales_tax_amount, 0) as sales_tax,
                COALESCE(pii.further_tax_amount, 0) as fur_tax,
                (COALESCE(pii.net_amount, 0) + COALESCE(pii.sales_tax_amount, 0) + COALESCE(pii.further_tax_amount, 0)) as amt_incl_tax
            FROM purchase_invoices pi
            INNER JOIN purchase_invoice_items pii ON pi.id = pii.invoice_id
            LEFT JOIN coa_list cl ON pi.vendor_coa_id = cl.id
            LEFT JOIN inv_items itm ON pii.item_coa_id = itm.id
            WHERE pi.company_id = ? AND COALESCE(pi.is_cancelled, 0) = 0 AND pi.is_posted = 1
        ";

        $params = [$company_id];

        if (!empty($item_code)) {
            $query .= " AND itm.code = ?";
            $params[] = $item_code;
        }

        if (!empty($vendor_code)) {
            $query .= " AND cl.code = ?";
            $params[] = $vendor_code;
        }

        if (!empty($employee_id)) {
            $query .= " AND pi.employee_ref = ?";
            $params[] = $employee_id;
        }

        if (!empty($date_from)) {
            $dateFromDb = date('Y-m-d', strtotime(str_replace('-', '/', $date_from)));
            $query .= " AND pi.invoice_date >= ?";
            $params[] = $dateFromDb;
        }

        if (!empty($date_to)) {
            $dateToDb = date('Y-m-d', strtotime(str_replace('-', '/', $date_to)));
            $query .= " AND pi.invoice_date <= ?";
            $params[] = $dateToDb;
        }

        $query .= " ORDER BY pi.invoice_date ASC, pi.serial_no ASC, pii.id ASC";

        $stmt = $pdo->prepare($query);
        $stmt->execute($params);
        $data = $stmt->fetchAll(PDO::FETCH_ASSOC);

        foreach ($data as &$row) {
            $pieces = floatval($row['pieces'] ?? 0);
            $qty = floatval($row['quantity'] ?? 0);
            $qtyPerPiece = floatval($row['qty_per_piece'] ?? 0);

            if ($pieces > 0) {
                $row['bags'] = round($pieces, 2);
            } elseif ($qtyPerPiece > 0 && $qty > 0) {
                $row['bags'] = round($qty / $qtyPerPiece, 2);
            } else {
                $row['bags'] = null;
            }
            unset($row['pieces'], $row['qty_per_piece']);
        }
        unset($row);

        echo json_encode($data);
        exit;
    } catch (PDOException $e) {
        echo json_encode(['error' => $e->getMessage()]);
        exit;
    }
} else {
    echo json_encode(['error' => 'Invalid action']);
    exit;
}

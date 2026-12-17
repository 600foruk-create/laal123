<?php
ini_set('display_errors', 1);
error_reporting(E_ALL);
header('Content-Type: application/json');
require_once 'db_config.php';

$action = $_GET['action'] ?? $_POST['action'] ?? '';
$company_id = $_GET['company_id'] ?? $_POST['company_id'] ?? 1;

function ipsResolveKgPerBag($item) {
    $raw = floatval($item['unit_weight'] ?? 0);
    if ($raw <= 0) $raw = floatval($item['qty_per_piece'] ?? 0);
    if ($raw <= 0 && !empty($item['item_name']) && preg_match('/(\d+(?:\.\d+)?)\s*KG\b/i', $item['item_name'], $m)) {
        $raw = floatval($m[1]);
    }
    return ($raw > 0) ? $raw : 25.0;
}

if ($_SERVER['REQUEST_METHOD'] === 'GET' && $action === 'get_item_categories') {
    try {
        $stmt = $pdo->prepare("SELECT id, name FROM inv_main_categories WHERE company_id = ? ORDER BY name");
        $stmt->execute([$company_id]);
        sendResponse($stmt->fetchAll(PDO::FETCH_ASSOC));
    } catch (Exception $e) {
        sendResponse(['error' => $e->getMessage()], 500);
    }
}

if ($_SERVER['REQUEST_METHOD'] === 'GET' && $action === 'get_item_sub_categories') {
    try {
        $mainId = $_GET['main_id'] ?? 0;
        $sql = "SELECT id, name FROM inv_sub_categories WHERE company_id = ?";
        $params = [$company_id];
        if ($mainId > 0) {
            $sql .= " AND main_id = ?";
            $params[] = $mainId;
        }
        $sql .= " ORDER BY name";
        $stmt = $pdo->prepare($sql);
        $stmt->execute($params);
        sendResponse($stmt->fetchAll(PDO::FETCH_ASSOC));
    } catch (Exception $e) {
        sendResponse(['error' => $e->getMessage()], 500);
    }
}

if ($_SERVER['REQUEST_METHOD'] === 'GET' && $action === 'get_vendor_categories') {
    try {
        $sql = "SELECT id, name FROM coa_sub WHERE company_id = ? AND main_id IN (
                    SELECT id FROM coa_main WHERE company_id = ? AND code = '210'
                ) ORDER BY name";
        $stmt = $pdo->prepare($sql);
        $stmt->execute([$company_id, $company_id]);
        sendResponse($stmt->fetchAll(PDO::FETCH_ASSOC));
    } catch (Exception $e) {
        sendResponse(['error' => $e->getMessage()], 500);
    }
}

if ($_SERVER['REQUEST_METHOD'] === 'GET' && $action === 'get_report_data') {
    $taxFilter = $_GET['tax_filter'] ?? 'all';
    $itemCategoryId = $_GET['item_category_id'] ?? '';
    $itemSubCategoryId = $_GET['item_sub_category_id'] ?? '';
    $vendorTypeId = $_GET['vendor_type_id'] ?? '';
    $vendorId = $_GET['vendor_id'] ?? '';
    $employeeId = $_GET['employee_id'] ?? '';
    $dateFrom = $_GET['date_from'] ?? '';
    $dateTo = $_GET['date_to'] ?? '';

    $piWhere = "pi.company_id = ? AND COALESCE(pi.is_cancelled, 0) = 0";
    $params = [$company_id];

    if ($taxFilter === 'sales_tax') {
        $piWhere .= " AND pi.is_tax_invoice = 1";
    } elseif ($taxFilter === 'non_sales_tax') {
        $piWhere .= " AND pi.is_tax_invoice = 0";
    }

    if ($itemCategoryId !== '' && $itemCategoryId !== 'all') {
        $piWhere .= " AND sub.main_id = ?";
        $params[] = $itemCategoryId;
    }

    if ($itemSubCategoryId !== '' && $itemSubCategoryId !== 'all') {
        $piWhere .= " AND itm.sub_id = ?";
        $params[] = $itemSubCategoryId;
    }

    if ($vendorTypeId !== '' && $vendorTypeId !== 'all') {
        $piWhere .= " AND cl.sub_id = ?";
        $params[] = $vendorTypeId;
    }

    if ($vendorId !== '') {
        $piWhere .= " AND pi.vendor_coa_id = ?";
        $params[] = $vendorId;
    }

    if ($employeeId !== '') {
        $piWhere .= " AND pi.employee_ref = ?";
        $params[] = $employeeId;
    }

    if ($dateFrom !== '') {
        $piWhere .= " AND pi.invoice_date >= ?";
        $params[] = $dateFrom;
    }
    if ($dateTo !== '') {
        $piWhere .= " AND pi.invoice_date <= ?";
        $params[] = $dateTo;
    }

    try {
        $sql = "
            SELECT
                itm.id as item_id,
                itm.code as item_code,
                itm.name as item_name,
                COALESCE(NULLIF(pii.unit, ''), itm.unit, '') as unit,
                COALESCE(itm.unit_weight, 0) as unit_weight,
                COALESCE(itm.qty_per_piece, 0) as qty_per_piece,
                COALESCE(pii.pieces, 0) as pieces,
                COALESCE(pii.quantity, 0) as quantity,
                COALESCE(pii.net_amount, 0) as net_amount,
                COALESCE(pii.rate, 0) as rate
            FROM purchase_invoices pi
            INNER JOIN purchase_invoice_items pii ON pi.id = pii.invoice_id
            INNER JOIN inv_items itm ON pii.item_coa_id = itm.id
            LEFT JOIN inv_sub_categories sub ON itm.sub_id = sub.id
            LEFT JOIN coa_list cl ON pi.vendor_coa_id = cl.id
            WHERE $piWhere
            ORDER BY itm.code ASC, pii.id ASC
        ";

        $stmt = $pdo->prepare($sql);
        $stmt->execute($params);
        $rows = $stmt->fetchAll(PDO::FETCH_ASSOC);

        $grouped = [];
        foreach ($rows as $r) {
            $itemId = $r['item_id'];
            if (!isset($grouped[$itemId])) {
                $grouped[$itemId] = [
                    'item_id' => $itemId,
                    'item_code' => $r['item_code'],
                    'item_name' => $r['item_name'],
                    'unit' => $r['unit'],
                    'total_bags' => 0.0,
                    'total_quantity' => 0.0,
                    'total_amount' => 0.0,
                    'min_rate' => null,
                    'max_rate' => 0.0,
                    'rate_sum' => 0.0,
                    'rate_count' => 0
                ];
            }

            if ($grouped[$itemId]['unit'] === '' && $r['unit'] !== '') {
                $grouped[$itemId]['unit'] = $r['unit'];
            }

            $qty = floatval($r['quantity']);
            $pieces = floatval($r['pieces']);
            $kgPerBag = ipsResolveKgPerBag($r);

            if ($pieces > 0) {
                $bags = $pieces;
            } elseif ($qty > 0) {
                $bags = $qty / $kgPerBag;
            } else {
                $bags = 0.0;
            }

            $rate = floatval($r['rate']);
            $amt = floatval($r['net_amount']);

            $grouped[$itemId]['total_bags'] += $bags;
            $grouped[$itemId]['total_quantity'] += $qty;
            $grouped[$itemId]['total_amount'] += $amt;

            if ($rate > 0) {
                if ($grouped[$itemId]['min_rate'] === null || $rate < $grouped[$itemId]['min_rate']) {
                    $grouped[$itemId]['min_rate'] = $rate;
                }
                if ($rate > $grouped[$itemId]['max_rate']) {
                    $grouped[$itemId]['max_rate'] = $rate;
                }
                $grouped[$itemId]['rate_sum'] += $rate;
                $grouped[$itemId]['rate_count']++;
            }
        }

        $results = [];
        foreach ($grouped as $g) {
            $avgRate = $g['rate_count'] > 0 ? ($g['rate_sum'] / $g['rate_count']) : 0.0;
            $results[] = [
                'item_id' => $g['item_id'],
                'item_code' => $g['item_code'],
                'item_name' => $g['item_name'],
                'unit' => $g['unit'],
                'total_bags' => round($g['total_bags'], 2),
                'total_quantity' => round($g['total_quantity'], 2),
                'total_amount' => round($g['total_amount'], 2),
                'min_rate' => $g['min_rate'] !== null ? round($g['min_rate'], 2) : 0.0,
                'max_rate' => round($g['max_rate'], 2),
                'avg_rate' => round($avgRate, 2)
            ];
        }

        sendResponse($results);
    } catch (Exception $e) {
        sendResponse(['error' => $e->getMessage()], 500);
    }
}

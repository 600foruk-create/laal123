<?php
require 'db_config.php';

header('Content-Type: application/json');

$action = $_GET['action'] ?? '';

if ($action === 'get_data') {
    $company_id = $_GET['company_id'] ?? 1;
    $category_id = $_GET['category_id'] ?? null;
    $sub_category_id = $_GET['sub_category_id'] ?? null;
    $location_id = $_GET['location_id'] ?? null;
    $from_date = $_GET['from_date'] ?? null;
    $to_date = $_GET['to_date'] ?? null;

    $sql = "
        SELECT
            i.id as item_id,
            i.code as item_code,
            i.hs_code as hs_code,
            i.name as item_name,
            i.unit,
            COALESCE(i.qty_per_piece, 0) as qty_per_piece,
            COALESCE(mii.pieces, 0) as pieces,
            COALESCE(mii.qty, 0) as qty,
            COALESCE(mii.amount, 0) as amount
        FROM material_issue_note_items mii
        JOIN material_issue_notes m ON m.id = mii.min_id
        JOIN inv_items i ON mii.item_id = i.id
        LEFT JOIN inv_sub_categories sc ON i.sub_id = sc.id
        WHERE m.company_id = ? AND COALESCE(m.is_cancelled, 0) = 0
    ";

    $params = [$company_id];

    if ($category_id) {
        $sql .= " AND sc.main_id = ?";
        $params[] = $category_id;
    }
    if ($sub_category_id) {
        $sql .= " AND i.sub_id = ?";
        $params[] = $sub_category_id;
    }
    if ($location_id) {
        $sql .= " AND m.inventory_location_id = ?";
        $params[] = $location_id;
    }
    if ($from_date && $to_date) {
        $sql .= " AND m.date BETWEEN ? AND ?";
        $params[] = $from_date;
        $params[] = $to_date;
    }

    $sql .= " ORDER BY i.name ASC, mii.id ASC";

    try {
        $stmt = $pdo->prepare($sql);
        $stmt->execute($params);
        $rows = $stmt->fetchAll(PDO::FETCH_ASSOC);

        $grouped = [];
        foreach ($rows as $r) {
            $itemId = $r['item_id'];
            if (!isset($grouped[$itemId])) {
                $grouped[$itemId] = [
                    'item_code' => $r['item_code'],
                    'hs_code' => $r['hs_code'],
                    'item_name' => $r['item_name'],
                    'unit' => $r['unit'],
                    'total_bags' => 0.0,
                    'has_bags' => false,
                    'total_qty' => 0.0,
                    'total_amount' => 0.0
                ];
            }

            $qty = floatval($r['qty']);
            $pieces = floatval($r['pieces']);
            $qtyPerPiece = floatval($r['qty_per_piece']);

            if ($pieces > 0) {
                $grouped[$itemId]['total_bags'] += $pieces;
                $grouped[$itemId]['has_bags'] = true;
            } elseif ($qtyPerPiece > 0 && $qty > 0) {
                $grouped[$itemId]['total_bags'] += ($qty / $qtyPerPiece);
                $grouped[$itemId]['has_bags'] = true;
            }

            $grouped[$itemId]['total_qty'] += $qty;
            $grouped[$itemId]['total_amount'] += floatval($r['amount']);
        }

        $data = [];
        foreach ($grouped as $g) {
            $avgRate = $g['total_qty'] > 0 ? ($g['total_amount'] / $g['total_qty']) : 0.0;
            $data[] = [
                'item_code' => $g['item_code'],
                'hs_code' => $g['hs_code'],
                'item_name' => $g['item_name'],
                'unit' => $g['unit'],
                'total_bags' => $g['has_bags'] ? round($g['total_bags'], 2) : null,
                'total_qty' => round($g['total_qty'], 2),
                'avg_rate' => round($avgRate, 2),
                'total_amount' => round($g['total_amount'], 2)
            ];
        }

        echo json_encode($data);
    } catch (PDOException $e) {
        echo json_encode(['error' => 'Database error: ' . $e->getMessage()]);
    }
    exit;
}

echo json_encode(['error' => 'Invalid action']);

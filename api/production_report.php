<?php
require 'db_config.php';
require_once 'inventory_costing_helpers.php';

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
            i.hs_code,
            i.name as item_name,
            i.unit,
            i.category_type,
            COALESCE(i.unit_weight, 0) as unit_weight,
            COALESCE(i.qty_per_piece, 0) as qty_per_piece,
            COALESCE(i.carton, 0) as carton,
            sc.name as sub_category_name,
            mc.name as main_category_name,
            mc.category_type as main_category_type,
            COALESCE(pni.pieces, 0) as pieces,
            COALESCE(pni.qty, 0) as qty,
            COALESCE(pni.amount, 0) as amount
        FROM production_note_items pni
        JOIN production_notes pn ON pn.id = pni.pn_id
        JOIN inv_items i ON pni.item_id = i.id
        LEFT JOIN inv_sub_categories sc ON i.sub_id = sc.id
        LEFT JOIN inv_main_categories mc ON sc.main_id = mc.id
        WHERE pn.company_id = ?
          AND COALESCE(pn.is_cancelled, 0) = 0
          AND (pni.qty > 0 OR pni.pieces > 0)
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
        $sql .= " AND pn.inventory_location_id = ?";
        $params[] = $location_id;
    }
    if ($from_date && $to_date) {
        $sql .= " AND pn.date BETWEEN ? AND ?";
        $params[] = $from_date;
        $params[] = $to_date;
    }

    $sql .= " ORDER BY i.name ASC, pni.id ASC";

    try {
        $stmt = $pdo->prepare($sql);
        $stmt->execute($params);
        $rows = $stmt->fetchAll(PDO::FETCH_ASSOC);

        $grouped = [];
        foreach ($rows as $r) {
            $itemId = $r['item_id'];
            if (!isset($grouped[$itemId])) {
                $unitDef = resolveItemCategoryAndUnits($r);
                $grouped[$itemId] = [
                    'item_code' => $r['item_code'],
                    'hs_code' => $r['hs_code'],
                    'item_name' => $r['item_name'],
                    'unit' => $r['unit'],
                    'unit_def' => $unitDef,
                    'total_pieces' => 0.0,
                    'total_qty' => 0.0,
                    'total_amount' => 0.0
                ];
            }
            $grouped[$itemId]['total_pieces'] += floatval($r['pieces']);
            $grouped[$itemId]['total_qty'] += floatval($r['qty']);
            $grouped[$itemId]['total_amount'] += floatval($r['amount']);
        }

        $data = [];
        foreach ($grouped as $g) {
            $totPcs = $g['total_pieces'];
            $totQty = $g['total_qty'];
            $totAmt = $g['total_amount'];
            $unitDef = $g['unit_def'];
            $grp = $unitDef['group'] ?? 'Other';
            $u = strtoupper(trim((string)($g['unit'] ?? '')));

            $ctnBags = null;
            $pcs = null;
            $kg = null;

            if ($grp === 'Fittings') {
                $pcsPerCtn = ($unitDef['pcs_per_ctn'] ?? 0) > 0 ? floatval($unitDef['pcs_per_ctn']) : 1.0;
                $wtPerPc = ($unitDef['weight_per_pc'] ?? 0) > 0 ? floatval($unitDef['weight_per_pc']) : 0.0;
                if (strpos($u, 'CTN') !== false || strpos($u, 'CARTON') !== false) {
                    $ctn = $totQty;
                    $pcsVal = ($totPcs != 0 && abs($totPcs - $totQty) > 0.01) ? $totPcs : ($ctn * $pcsPerCtn);
                    $kgVal = $wtPerPc > 0 ? ($pcsVal * $wtPerPc) : 0.0;
                } elseif (strpos($u, 'KG') !== false) {
                    $kgVal = $totQty;
                    $pcsVal = $totPcs != 0 ? $totPcs : ($wtPerPc > 0 ? ($kgVal / $wtPerPc) : 0.0);
                    $ctn = $pcsVal / $pcsPerCtn;
                } else {
                    $pcsVal = $totPcs != 0 ? $totPcs : $totQty;
                    $ctn = $pcsVal / $pcsPerCtn;
                    $kgVal = $wtPerPc > 0 ? ($pcsVal * $wtPerPc) : 0.0;
                }
                $ctnBags = round($ctn, 2);
                $pcs = round($pcsVal, 2);
                $kg = round($kgVal, 2);
            } elseif ($grp === 'PVC Pipes') {
                $wtPerPc = ($unitDef['weight_per_pc'] ?? 0) > 0 ? floatval($unitDef['weight_per_pc']) : 0.0;
                if (strpos($u, 'KG') !== false) {
                    $kgVal = $totQty;
                    $pcsVal = $totPcs != 0 ? $totPcs : ($wtPerPc > 0 ? ($kgVal / $wtPerPc) : 0.0);
                } else {
                    $pcsVal = $totPcs != 0 ? $totPcs : $totQty;
                    $kgVal = ($wtPerPc > 0 && ($u === 'PCS' || $u === '' || abs($totQty - $pcsVal) < 0.01)) ? ($pcsVal * $wtPerPc) : $totQty;
                }
                $pcs = round($pcsVal, 2);
                $kg = round($kgVal, 2);
            } elseif ($grp === 'Raw Material') {
                $kgPerBag = ($unitDef['kg_per_bag'] ?? 0) > 0 ? floatval($unitDef['kg_per_bag']) : 25.0;
                if (strpos($u, 'BAG') !== false) {
                    $bagsVal = $totPcs != 0 ? $totPcs : $totQty;
                    $kgVal = ($totQty != 0 && abs($totQty - $bagsVal) > 0.01) ? $totQty : ($bagsVal * $kgPerBag);
                } else {
                    $kgVal = $totQty;
                    $bagsVal = $totPcs != 0 ? $totPcs : ($kgVal / $kgPerBag);
                }
                $ctnBags = round($bagsVal, 2);
                $kg = round($kgVal, 2);
            } else {
                $pcs = round($totPcs != 0 ? $totPcs : $totQty, 2);
            }

            $avgRate = $totQty > 0 ? ($totAmt / $totQty) : ($totPcs > 0 ? ($totAmt / $totPcs) : 0.0);

            $data[] = [
                'item_code' => $g['item_code'],
                'hs_code' => $g['hs_code'],
                'item_name' => $g['item_name'],
                'unit' => $g['unit'],
                'item_group' => $grp,
                'ctn_bags' => $ctnBags,
                'pcs' => $pcs,
                'kg' => $kg,
                'total_pieces' => round($totPcs, 2),
                'total_qty' => round($totQty, 2),
                'avg_rate' => round($avgRate, 2),
                'total_amount' => round($totAmt, 2)
            ];
        }

        echo json_encode($data);
    } catch (PDOException $e) {
        echo json_encode(['error' => 'Database error: ' . $e->getMessage()]);
    }
    exit;
}

echo json_encode(['error' => 'Invalid action']);

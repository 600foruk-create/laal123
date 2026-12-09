<?php
require_once 'db_config.php';
header('Content-Type: application/json; charset=utf-8');

$action = $_GET['action'] ?? $_POST['action'] ?? '';
$company_id = intval($_GET['company_id'] ?? $_POST['company_id'] ?? $_SESSION['company_id'] ?? 1);

function isRawMaterialItemRow($it) {
    $catType = strtoupper(trim((string)($it['category_type'] ?? '')));
    $mainCat = strtoupper(trim((string)($it['category_name'] ?? '')));
    $subCat  = strtoupper(trim((string)($it['sub_name'] ?? '')));
    $name    = strtoupper(trim((string)($it['name'] ?? '')));

    if ($catType === 'RAW MATERIAL' || strpos($catType, 'RAW') !== false || strpos($mainCat, 'RAW') !== false || strpos($subCat, 'RAW') !== false) {
        return true;
    }
    foreach (['RESIN', 'CALCIUM', 'STABILIZER', 'TITANIUM', 'LUBRICANT', 'COMPOUND', 'PIGMENT', 'WAX', 'CHEMICAL', 'FILLER', 'CPE'] as $kw) {
        if (strpos($name, $kw) !== false) return true;
    }
    return false;
}

function resolveKgPerBag($it) {
    $raw = floatval($it['unit_weight'] ?? 0);
    if ($raw <= 0) $raw = floatval($it['qty_per_piece'] ?? 0);
    if ($raw <= 0 && !empty($it['name']) && preg_match('/(\d+(?:\.\d+)?)\s*KG\b/i', $it['name'], $m)) {
        $raw = floatval($m[1]);
    }
    return ($raw > 0) ? $raw : 25.0;
}

if ($action === 'get_meta') {
    try {
        $stmtCats = $pdo->prepare("
            SELECT id, name, category_type
            FROM inv_main_categories
            WHERE company_id = ?
            ORDER BY name ASC
        ");
        $stmtCats->execute([$company_id]);
        $categories = $stmtCats->fetchAll(PDO::FETCH_ASSOC);

        $stmtItems = $pdo->prepare("
            SELECT i.id, i.code, i.name, i.unit, i.purchase_price, i.category_type,
                   COALESCE(i.unit_weight, 0) as unit_weight,
                   COALESCE(i.qty_per_piece, 0) as qty_per_piece,
                   sc.id as sub_id, sc.name as sub_name,
                   sc.main_id as category_id, mc.name as category_name,
                   b.id as brand_id, b.name as brand_name
            FROM inv_items i
            LEFT JOIN inv_sub_categories sc ON i.sub_id = sc.id
            LEFT JOIN inv_main_categories mc ON sc.main_id = mc.id
            LEFT JOIN inv_brands b ON i.brand_id = b.id
            WHERE i.company_id = ? AND (i.is_inactive = 0 OR i.is_inactive IS NULL)
            ORDER BY i.name ASC
        ");
        $stmtItems->execute([$company_id]);
        $allItems = $stmtItems->fetchAll(PDO::FETCH_ASSOC);

        $rawItems = array_values(array_filter($allItems, 'isRawMaterialItemRow'));

        $stmtBrands = $pdo->prepare("SELECT id, name FROM inv_brands WHERE company_id = ? ORDER BY name ASC");
        $stmtBrands->execute([$company_id]);
        $brands = $stmtBrands->fetchAll(PDO::FETCH_ASSOC);

        $stmtSuppliers = $pdo->prepare("
            SELECT cl.id, cl.code, cl.name
            FROM coa_list cl
            INNER JOIN vendors v ON cl.id = v.coa_list_id
            WHERE cl.company_id = ?
            ORDER BY cl.name ASC
        ");
        $stmtSuppliers->execute([$company_id]);
        $suppliers = $stmtSuppliers->fetchAll(PDO::FETCH_ASSOC);

        $compRow = [];
        try {
            $cStmt = $pdo->prepare("SELECT id, name, address, phone, email, gst, ntn, logo_data FROM companies WHERE id = ?");
            $cStmt->execute([$company_id]);
            $compRow = $cStmt->fetch(PDO::FETCH_ASSOC) ?: [];
        } catch (Exception $ce) {}

        echo json_encode([
            'status' => 'success',
            'company' => $compRow,
            'categories' => $categories,
            'brands' => $brands,
            'raw_materials' => !empty($rawItems) ? $rawItems : $allItems,
            'all_items' => $allItems,
            'suppliers' => $suppliers,
            'default_from_date' => date('Y-m-01'),
            'default_to_date' => date('Y-m-d'),
            'today' => date('Y-m-d')
        ]);
    } catch (Exception $e) {
        echo json_encode(['status' => 'error', 'message' => $e->getMessage()]);
    }
    exit;
}

if ($action === 'get_report') {
    try {
        $fromDate   = trim($_GET['from_date'] ?? '');
        $toDate     = trim($_GET['to_date'] ?? '');
        $itemId     = !empty($_GET['item_id']) ? intval($_GET['item_id']) : 0;
        $categoryId = !empty($_GET['category_id']) ? intval($_GET['category_id']) : 0;
        $brandId    = !empty($_GET['brand_id']) ? intval($_GET['brand_id']) : 0;
        $vendorId   = !empty($_GET['vendor_id']) ? intval($_GET['vendor_id']) : 0;
        $taxFilter  = trim($_GET['tax_filter'] ?? 'all');      // all | tax | non_tax
        $rateBasis  = trim($_GET['rate_basis'] ?? 'excl_tax'); // excl_tax | incl_tax | landed
        $rawOnly    = isset($_GET['raw_only']) ? (intval($_GET['raw_only']) === 1) : true;
        $search     = trim($_GET['search'] ?? '');
        $sortOrder  = strtolower(trim($_GET['sort'] ?? 'desc')) === 'asc' ? 'asc' : 'desc';

        // Fetch invoice line totals for proportional freight allocation when landed basis is active
        $invTotalsMap = [];
        if ($rateBasis === 'landed') {
            $totSql = "
                SELECT pii.invoice_id,
                       SUM(COALESCE(NULLIF(pii.net_amount, 0), pii.quantity * pii.rate, 0)) as total_line_net
                FROM purchase_invoice_items pii
                INNER JOIN purchase_invoices pi ON pii.invoice_id = pi.id
                WHERE pi.company_id = ? AND pi.is_cancelled = 0
                GROUP BY pii.invoice_id
            ";
            $tStmt = $pdo->prepare($totSql);
            $tStmt->execute([$company_id]);
            foreach ($tStmt->fetchAll(PDO::FETCH_ASSOC) as $tr) {
                $invTotalsMap[intval($tr['invoice_id'])] = floatval($tr['total_line_net']);
            }
        }

        // Query ALL historical rows matching structural filters chronologically so Prev Rate works even across period boundaries
        $sql = "
            SELECT
                pi.id as invoice_id,
                pi.serial_no as serial_no,
                pi.invoice_date,
                pi.is_tax_invoice,
                pi.vendor_invoice_no,
                COALESCE(pi.carriage_freight, 0) as carriage_freight,
                pi.vendor_coa_id,
                cl.code as vendor_code,
                cl.name as vendor_name,
                pii.id as line_id,
                pii.item_coa_id as item_id,
                i.code as item_code,
                i.name as item_name,
                i.unit as item_unit,
                i.category_type,
                COALESCE(i.unit_weight, 0) as unit_weight,
                COALESCE(i.qty_per_piece, 0) as qty_per_piece,
                sc.name as sub_name,
                mc.id as category_id,
                mc.name as category_name,
                b.name as brand_name,
                pii.pieces,
                pii.quantity,
                pii.unit as line_unit,
                pii.rate,
                pii.gross_amount,
                pii.discount_amount,
                pii.sales_tax_amount,
                pii.further_tax_amount,
                pii.net_amount
            FROM purchase_invoice_items pii
            INNER JOIN purchase_invoices pi ON pii.invoice_id = pi.id
            INNER JOIN inv_items i ON pii.item_coa_id = i.id
            LEFT JOIN coa_list cl ON pi.vendor_coa_id = cl.id
            LEFT JOIN inv_sub_categories sc ON i.sub_id = sc.id
            LEFT JOIN inv_main_categories mc ON sc.main_id = mc.id
            LEFT JOIN inv_brands b ON i.brand_id = b.id
            WHERE pi.company_id = ?
              AND pi.is_cancelled = 0
              AND (pi.is_posted = 1 OR pi.is_posted IS NULL)
        ";
        $params = [$company_id];

        if ($itemId > 0) {
            $sql .= " AND pii.item_coa_id = ?";
            $params[] = $itemId;
        }
        if ($categoryId > 0) {
            $sql .= " AND mc.id = ?";
            $params[] = $categoryId;
        }
        if ($brandId > 0) {
            $sql .= " AND i.brand_id = ?";
            $params[] = $brandId;
        }
        if ($vendorId > 0) {
            $sql .= " AND pi.vendor_coa_id = ?";
            $params[] = $vendorId;
        }
        if ($taxFilter === 'tax') {
            $sql .= " AND pi.is_tax_invoice = 1";
        } elseif ($taxFilter === 'non_tax') {
            $sql .= " AND (pi.is_tax_invoice = 0 OR pi.is_tax_invoice IS NULL)";
        }

        $sql .= " ORDER BY pii.item_coa_id ASC, pi.invoice_date ASC, pi.serial_no ASC, pii.id ASC";
        $stmt = $pdo->prepare($sql);
        $stmt->execute($params);
        $allChronoRows = $stmt->fetchAll(PDO::FETCH_ASSOC);

        $prevByItem = [];
        $filteredRows = [];
        $itemAgg = [];
        $uniqueBills = [];

        foreach ($allChronoRows as $r) {
            if ($rawOnly && !isRawMaterialItemRow([
                'category_type' => $r['category_type'],
                'category_name' => $r['category_name'],
                'sub_name'      => $r['sub_name'],
                'name'          => $r['item_name']
            ])) {
                continue;
            }

            $iid = intval($r['item_id']);
            $kgPerBag = resolveKgPerBag([
                'unit_weight'   => $r['unit_weight'],
                'qty_per_piece' => $r['qty_per_piece'],
                'name'          => $r['item_name']
            ]);

            $pieces = floatval($r['pieces'] ?? 0);
            $qty    = floatval($r['quantity'] ?? 0);
            $unitU  = strtoupper(trim((string)($r['line_unit'] ?: $r['item_unit'] ?: '')));

            // Standardize totalKg and bags
            if ($qty > 0 && ($unitU === 'BAG' || $unitU === 'BAGS') && $pieces > 0 && abs($qty - $pieces) < 0.01) {
                $bags = $pieces;
                $totalKg = $pieces * $kgPerBag;
            } elseif ($qty > 0) {
                $totalKg = $qty;
                $bags = ($pieces > 0) ? $pieces : ($totalKg / $kgPerBag);
            } elseif ($pieces > 0) {
                $bags = $pieces;
                $totalKg = $pieces * $kgPerBag;
            } else {
                continue;
            }
            if ($totalKg <= 0) continue;

            // Compute line amount according to rateBasis
            $gross   = floatval($r['gross_amount'] ?? 0);
            $disc    = floatval($r['discount_amount'] ?? 0);
            $stAmt   = floatval($r['sales_tax_amount'] ?? 0);
            $ftAmt   = floatval($r['further_tax_amount'] ?? 0);
            $netAmt  = floatval($r['net_amount'] ?? 0);
            $rawRate = floatval($r['rate'] ?? 0);

            $inclAmt = ($netAmt > 0) ? $netAmt : max(0, ($gross > 0 ? $gross - $disc : $qty * $rawRate) + $stAmt + $ftAmt);
            $exclAmt = ($netAmt > 0) ? max(0, $netAmt - $stAmt - $ftAmt) : max(0, ($gross > 0 ? $gross - $disc : $qty * $rawRate));

            $freightShare = 0.0;
            if ($rateBasis === 'landed') {
                $invId = intval($r['invoice_id']);
                $invFreight = floatval($r['carriage_freight'] ?? 0);
                $invBaseTot = $invTotalsMap[$invId] ?? $inclAmt;
                if ($invFreight > 0 && $invBaseTot > 0) {
                    $freightShare = ($inclAmt / $invBaseTot) * $invFreight;
                }
                $effectiveAmt = $exclAmt + $freightShare;
            } elseif ($rateBasis === 'incl_tax') {
                $effectiveAmt = $inclAmt;
            } else {
                $effectiveAmt = $exclAmt;
            }

            $rateKg  = round($effectiveAmt / $totalKg, 4);
            $rateBag = round(($bags > 0 ? ($effectiveAmt / $bags) : ($rateKg * $kgPerBag)), 2);

            $prev = $prevByItem[$iid] ?? null;
            $prevRateKg  = $prev ? $prev['rate_kg'] : null;
            $prevRateBag = $prev ? $prev['rate_bag'] : null;
            $prevDate    = $prev ? $prev['date'] : null;
            $prevBill    = $prev ? $prev['bill_no'] : null;

            $diffKg  = ($prevRateKg !== null) ? round($rateKg - $prevRateKg, 4) : null;
            $diffBag = ($prevRateBag !== null) ? round($rateBag - $prevRateBag, 2) : null;
            $diffPct = ($prevRateKg !== null && $prevRateKg > 0) ? round((($rateKg - $prevRateKg) / $prevRateKg) * 100.0, 2) : null;

            $billNo = (intval($r['is_tax_invoice']) === 1 ? 'TI-' : 'PI-') . str_pad($r['serial_no'], 4, '0', STR_PAD_LEFT);
            $invDate = $r['invoice_date'];

            // Always update prevByItem before date-range filtering so in-period purchases reflect prior history
            $prevByItem[$iid] = [
                'rate_kg'  => $rateKg,
                'rate_bag' => $rateBag,
                'date'     => $invDate,
                'bill_no'  => $billNo
            ];

            // Apply Date Range filter
            if ($fromDate !== '' && $invDate < $fromDate) continue;
            if ($toDate !== '' && $invDate > $toDate) continue;

            // Apply Search filter
            if ($search !== '') {
                $sLow = strtolower($search);
                $hay = strtolower(($r['item_name'] ?? '') . ' ' . ($r['item_code'] ?? '') . ' ' . ($r['vendor_name'] ?? '') . ' ' . $billNo . ' ' . ($r['vendor_invoice_no'] ?? ''));
                if (strpos($hay, $sLow) === false) continue;
            }

            $rowObj = [
                'invoice_id'        => intval($r['invoice_id']),
                'bill_no'           => $billNo,
                'serial_no'         => intval($r['serial_no']),
                'vendor_invoice_no' => $r['vendor_invoice_no'] ?: '',
                'invoice_date'      => $invDate,
                'is_tax_invoice'    => intval($r['is_tax_invoice']),
                'item_id'           => $iid,
                'item_code'         => $r['item_code'],
                'item_name'         => $r['item_name'],
                'category_name'     => $r['category_name'] ?: '-',
                'brand_name'        => $r['brand_name'] ?: '-',
                'vendor_id'         => intval($r['vendor_coa_id']),
                'vendor_name'       => $r['vendor_name'] ?: '-',
                'kg_per_bag'        => round($kgPerBag, 2),
                'bags'              => round($bags, 2),
                'total_kg'          => round($totalKg, 2),
                'rate_bag'          => $rateBag,
                'rate_kg'           => round($rateKg, 2),
                'prev_rate_bag'     => $prevRateBag,
                'prev_rate_kg'      => ($prevRateKg !== null) ? round($prevRateKg, 2) : null,
                'prev_date'         => $prevDate,
                'prev_bill'         => $prevBill,
                'diff_bag'          => $diffBag,
                'diff_kg'           => ($diffKg !== null) ? round($diffKg, 2) : null,
                'diff_pct'          => $diffPct,
                'freight_share'     => round($freightShare, 2),
                'amount'            => round($effectiveAmt, 2)
            ];

            $filteredRows[] = $rowObj;
            $uniqueBills[intval($r['invoice_id'])] = true;

            // Aggregate Material Summary
            if (!isset($itemAgg[$iid])) {
                $itemAgg[$iid] = [
                    'item_id'         => $iid,
                    'item_code'       => $r['item_code'],
                    'item_name'       => $r['item_name'],
                    'category_name'   => $r['category_name'] ?: '-',
                    'kg_per_bag'      => round($kgPerBag, 2),
                    'purchases_count' => 0,
                    'total_bags'      => 0,
                    'total_kg'        => 0,
                    'total_amount'    => 0,
                    'min_rate_kg'     => $rateKg,
                    'max_rate_kg'     => $rateKg,
                    'first_rate_kg'   => $rateKg,
                    'first_date'      => $invDate,
                    'latest_rate_kg'  => $rateKg,
                    'latest_rate_bag' => $rateBag,
                    'latest_date'     => $invDate,
                    'latest_diff_kg'  => $diffKg,
                    'latest_diff_pct' => $diffPct
                ];
            }
            $ag = &$itemAgg[$iid];
            $ag['purchases_count']++;
            $ag['total_bags'] += $bags;
            $ag['total_kg'] += $totalKg;
            $ag['total_amount'] += $effectiveAmt;
            if ($rateKg < $ag['min_rate_kg']) $ag['min_rate_kg'] = $rateKg;
            if ($rateKg > $ag['max_rate_kg']) $ag['max_rate_kg'] = $rateKg;
            $ag['latest_rate_kg']  = $rateKg;
            $ag['latest_rate_bag'] = $rateBag;
            $ag['latest_date']     = $invDate;
            $ag['latest_diff_kg']  = $diffKg;
            $ag['latest_diff_pct'] = $diffPct;
            unset($ag);
        }

        // Format item summary list
        $itemSummaryList = [];
        foreach ($itemAgg as $ag) {
            $avgKg = $ag['total_kg'] > 0 ? round($ag['total_amount'] / $ag['total_kg'], 2) : 0;
            $periodDiffKg = round($ag['latest_rate_kg'] - $ag['first_rate_kg'], 2);
            $periodDiffPct = $ag['first_rate_kg'] > 0 ? round(($periodDiffKg / $ag['first_rate_kg']) * 100.0, 2) : 0;
            $itemSummaryList[] = [
                'item_id'         => $ag['item_id'],
                'item_code'       => $ag['item_code'],
                'item_name'       => $ag['item_name'],
                'category_name'   => $ag['category_name'],
                'kg_per_bag'      => $ag['kg_per_bag'],
                'purchases_count' => $ag['purchases_count'],
                'total_bags'      => round($ag['total_bags'], 2),
                'total_kg'        => round($ag['total_kg'], 2),
                'total_amount'    => round($ag['total_amount'], 2),
                'min_rate_kg'     => round($ag['min_rate_kg'], 2),
                'avg_rate_kg'     => $avgKg,
                'max_rate_kg'     => round($ag['max_rate_kg'], 2),
                'first_rate_kg'   => round($ag['first_rate_kg'], 2),
                'first_date'      => $ag['first_date'],
                'latest_rate_kg'  => round($ag['latest_rate_kg'], 2),
                'latest_rate_bag' => round($ag['latest_rate_bag'], 2),
                'latest_date'     => $ag['latest_date'],
                'latest_diff_kg'  => ($ag['latest_diff_kg'] !== null) ? round($ag['latest_diff_kg'], 2) : null,
                'latest_diff_pct' => $ag['latest_diff_pct'],
                'period_diff_kg'  => $periodDiffKg,
                'period_diff_pct' => $periodDiffPct
            ];
        }
        usort($itemSummaryList, fn($a, $b) => strcmp($a['item_name'], $b['item_name']));

        // Global Summary KPIs
        $totBags = 0; $totKg = 0; $totAmt = 0;
        $minRow = null; $maxRow = null; $latestRow = null;
        foreach ($filteredRows as $fr) {
            $totBags += $fr['bags'];
            $totKg   += $fr['total_kg'];
            $totAmt  += $fr['amount'];
            if ($minRow === null || $fr['rate_kg'] < $minRow['rate_kg']) $minRow = $fr;
            if ($maxRow === null || $fr['rate_kg'] > $maxRow['rate_kg']) $maxRow = $fr;
            if ($latestRow === null || $fr['invoice_date'] >= $latestRow['invoice_date']) $latestRow = $fr;
        }

        // Sort output rows by date + serial
        usort($filteredRows, function($a, $b) use ($sortOrder) {
            $cmp = strcmp($a['invoice_date'], $b['invoice_date']);
            if ($cmp === 0) $cmp = ($a['serial_no'] <=> $b['serial_no']);
            return ($sortOrder === 'desc') ? -$cmp : $cmp;
        });

        echo json_encode([
            'status' => 'success',
            'rows' => $filteredRows,
            'item_summary' => $itemSummaryList,
            'summary' => [
                'total_bills'    => count($uniqueBills),
                'total_rows'     => count($filteredRows),
                'total_materials'=> count($itemSummaryList),
                'total_bags'     => round($totBags, 2),
                'total_kg'       => round($totKg, 2),
                'total_amount'   => round($totAmt, 2),
                'avg_rate_kg'    => $totKg > 0 ? round($totAmt / $totKg, 2) : 0,
                'min_rate_kg'    => $minRow ? $minRow['rate_kg'] : 0,
                'min_meta'       => $minRow ? ($minRow['item_name'] . ' (' . $minRow['invoice_date'] . ')') : '-',
                'max_rate_kg'    => $maxRow ? $maxRow['rate_kg'] : 0,
                'max_meta'       => $maxRow ? ($maxRow['item_name'] . ' (' . $maxRow['invoice_date'] . ')') : '-',
                'latest_diff_kg' => $latestRow ? $latestRow['diff_kg'] : null,
                'latest_diff_pct'=> $latestRow ? $latestRow['diff_pct'] : null,
                'latest_meta'    => $latestRow ? ($latestRow['item_name'] . ' (' . $latestRow['invoice_date'] . ')') : '-'
            ]
        ]);
    } catch (Exception $e) {
        echo json_encode(['status' => 'error', 'message' => $e->getMessage()]);
    }
    exit;
}

echo json_encode(['status' => 'error', 'message' => 'Unknown action']);

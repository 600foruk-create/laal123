<?php
header('Content-Type: application/json; charset=utf-8');
require_once 'db_config.php';
require_once 'security_pin_helpers.php';

session_write_close(); // Prevent session locking

// AUTO-MIGRATION: Ensure tables exist
try {
    // 1. Customer-specific Negotiated Item Prices
    $pdo->exec("CREATE TABLE IF NOT EXISTS customer_item_prices (
        id INT AUTO_INCREMENT PRIMARY KEY,
        company_id INT NOT NULL,
        customer_id INT NOT NULL,
        item_id INT NOT NULL,
        custom_price DECIMAL(20,4) NOT NULL DEFAULT 0,
        notes VARCHAR(255) DEFAULT NULL,
        updated_by VARCHAR(100) DEFAULT 'Admin',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        UNIQUE KEY `unique_cust_item` (company_id, customer_id, item_id),
        INDEX (company_id),
        INDEX (customer_id),
        INDEX (item_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;");

    // 2. Price Revision Master Table
    $pdo->exec("CREATE TABLE IF NOT EXISTS price_revisions (
        id INT AUTO_INCREMENT PRIMARY KEY,
        company_id INT NOT NULL,
        revision_no VARCHAR(50) NOT NULL,
        revision_date DATE NOT NULL,
        effective_date DATE NOT NULL,
        adjustment_type ENUM('Increase', 'Decrease') NOT NULL DEFAULT 'Increase',
        apply_to VARCHAR(50) NOT NULL DEFAULT 'All Customers',
        category_id INT DEFAULT NULL,
        brand_id INT DEFAULT NULL,
        item_id INT DEFAULT NULL,
        customer_id INT DEFAULT NULL,
        adjustment_method ENUM('Fixed', 'Percentage') NOT NULL DEFAULT 'Fixed',
        adjustment_value DECIMAL(15,4) NOT NULL DEFAULT 0,
        brand_adjustments_json LONGTEXT DEFAULT NULL,
        total_items_affected INT DEFAULT 0,
        total_customers_affected INT DEFAULT 0,
        avg_increase_rs DECIMAL(15,2) DEFAULT 0,
        avg_increase_pct DECIMAL(15,2) DEFAULT 0,
        remarks TEXT DEFAULT NULL,
        status ENUM('Active', 'Future', 'Reversed') NOT NULL DEFAULT 'Active',
        created_by VARCHAR(100) DEFAULT 'Admin',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        reversed_at DATETIME DEFAULT NULL,
        reversed_by VARCHAR(100) DEFAULT NULL,
        UNIQUE KEY `unique_rev_no` (company_id, revision_no),
        INDEX (company_id),
        INDEX (effective_date),
        INDEX (status)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;");

    // 3. Price Revision Detail Items (Audit Trail for Rollback)
    $pdo->exec("CREATE TABLE IF NOT EXISTS price_revision_items (
        id INT AUTO_INCREMENT PRIMARY KEY,
        revision_id INT NOT NULL,
        item_id INT NOT NULL,
        customer_id INT DEFAULT NULL, -- NULL = General / Factory rate, otherwise customer coa_id
        old_price DECIMAL(20,4) NOT NULL DEFAULT 0,
        adjustment_value DECIMAL(15,4) NOT NULL DEFAULT 0,
        new_price DECIMAL(20,4) NOT NULL DEFAULT 0,
        status ENUM('Applied', 'Reversed') NOT NULL DEFAULT 'Applied',
        INDEX (revision_id),
        INDEX (item_id),
        INDEX (customer_id),
        FOREIGN KEY (revision_id) REFERENCES price_revisions(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;");

    // 4. Multi-Tier Item Prices (Retailer / Dealer & Wholesaler)
    $pdo->exec("CREATE TABLE IF NOT EXISTS tier_item_prices (
        id INT AUTO_INCREMENT PRIMARY KEY,
        company_id INT NOT NULL,
        tier_key VARCHAR(30) NOT NULL,
        item_id INT NOT NULL,
        price DECIMAL(20,4) NOT NULL DEFAULT 0,
        updated_by VARCHAR(100) DEFAULT 'Admin',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        UNIQUE KEY `unique_tier_item` (company_id, tier_key, item_id),
        INDEX (company_id),
        INDEX (tier_key),
        INDEX (item_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;");

    // 5. Saved Print Banner & Custom Header Assets
    $pdo->exec("CREATE TABLE IF NOT EXISTS price_list_print_assets (
        id INT AUTO_INCREMENT PRIMARY KEY,
        company_id INT NOT NULL,
        asset_key VARCHAR(40) NOT NULL,
        image_data LONGTEXT NOT NULL,
        updated_by VARCHAR(100) DEFAULT 'Admin',
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        UNIQUE KEY `unique_company_asset` (company_id, asset_key),
        INDEX (company_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;");

    // 6. Shared Price List Snapshots (for Live Link & WhatsApp Sharing)
    $pdo->exec("CREATE TABLE IF NOT EXISTS price_list_shares (
        id INT AUTO_INCREMENT PRIMARY KEY,
        company_id INT NOT NULL,
        share_token VARCHAR(40) NOT NULL,
        title VARCHAR(255) NOT NULL DEFAULT 'Price List',
        catalog_date VARCHAR(60) DEFAULT '',
        html_snapshot LONGTEXT NOT NULL,
        created_by VARCHAR(100) DEFAULT 'Admin',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        UNIQUE KEY `unique_share_token` (share_token),
        INDEX (company_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;");

    try { $pdo->exec("ALTER TABLE price_revisions ADD COLUMN price_tier VARCHAR(30) NOT NULL DEFAULT 'General' AFTER apply_to"); } catch (Exception $eCol) {}
    try { $pdo->exec("ALTER TABLE price_revision_items ADD COLUMN tier_key VARCHAR(30) DEFAULT NULL AFTER customer_id"); } catch (Exception $eCol2) {}
    try { $pdo->exec("ALTER TABLE inv_items ADD COLUMN price_updated_at DATETIME DEFAULT NULL"); } catch (Exception $ePCol) {}
    try { $pdo->exec("ALTER TABLE inv_items ADD COLUMN discount_pct DECIMAL(6,2) NOT NULL DEFAULT 0"); } catch (Exception $eDisc1) {}
    try { $pdo->exec("ALTER TABLE tier_item_prices ADD COLUMN discount_pct DECIMAL(6,2) NOT NULL DEFAULT 0"); } catch (Exception $eDisc2) {}
    try { $pdo->exec("ALTER TABLE customer_item_prices ADD COLUMN discount_pct DECIMAL(6,2) NOT NULL DEFAULT 0"); } catch (Exception $eDisc3) {}
    try { $pdo->exec("UPDATE IGNORE tier_item_prices SET tier_key = 'Dealer / Wholesaler' WHERE tier_key IN ('Dealer', 'Wholesaler')"); } catch (Exception $eT) {}
    try { $pdo->exec("UPDATE price_revisions SET price_tier = 'Dealer / Wholesaler' WHERE price_tier IN ('Dealer', 'Wholesaler')"); } catch (Exception $eR) {}

} catch (Exception $e) {
    // Migration error fallback
}

function normalizePriceTier($tier) {
    $t = strtolower(trim((string)($tier ?? 'General')));
    if (in_array($t, ['all', 'all tiers', 'all price lists'], true)) return 'All';
    if ($t === 'retailer') return 'Retailer';
    if (in_array($t, ['dealer / wholesaler', 'dealer/wholesaler', 'dealer_wholesaler', 'dealer', 'wholesaler'], true)) {
        return 'Dealer / Wholesaler';
    }
    return 'General';
}

function getTargetTiers($priceTier) {
    return ($priceTier === 'All') ? ['General', 'Retailer', 'Dealer / Wholesaler'] : [$priceTier];
}

function computeAdjustedPrice($basePrice, $method, $value, $adjType) {
    $delta = ($method === 'Percentage') ? (($basePrice * $value) / 100.0) : $value;
    if ($adjType === 'Decrease') $delta = -$delta;
    return max(0, round($basePrice + $delta, 2));
}

$action = $_GET['action'] ?? $_POST['action'] ?? '';
$company_id = intval($_GET['company_id'] ?? $_POST['company_id'] ?? $_SESSION['company_id'] ?? 1);
$current_user = $_SESSION['username'] ?? 'Admin';

function activateDueFutureRevisions($pdo, $company_id, $current_user = 'System') {
    $today = date('Y-m-d');
    $dueStmt = $pdo->prepare("SELECT id, revision_no, COALESCE(NULLIF(price_tier, ''), 'General') AS price_tier FROM price_revisions WHERE company_id = ? AND status = 'Future' AND effective_date <= ? ORDER BY effective_date ASC, id ASC");
    $dueStmt->execute([$company_id, $today]);
    $dueRevs = $dueStmt->fetchAll(PDO::FETCH_ASSOC);
    if (empty($dueRevs)) return;

    $pdo->beginTransaction();
    try {
        $itemsStmt = $pdo->prepare("SELECT item_id, customer_id, tier_key, new_price FROM price_revision_items WHERE revision_id = ? AND status = 'Applied'");
        $updItem = $pdo->prepare("UPDATE inv_items SET selling_price = ?, price_updated_at = NOW() WHERE id = ? AND company_id = ?");
        $upsertTier = $pdo->prepare("
            INSERT INTO tier_item_prices (company_id, tier_key, item_id, price, updated_by)
            VALUES (?, ?, ?, ?, ?)
            ON DUPLICATE KEY UPDATE price = VALUES(price), updated_by = VALUES(updated_by)
        ");
        $upsertCust = $pdo->prepare("
            INSERT INTO customer_item_prices (company_id, customer_id, item_id, custom_price, notes, updated_by)
            VALUES (?, ?, ?, ?, ?, ?)
            ON DUPLICATE KEY UPDATE custom_price = VALUES(custom_price), updated_by = VALUES(updated_by)
        ");
        $markActive = $pdo->prepare("UPDATE price_revisions SET status = 'Active' WHERE id = ?");

        foreach ($dueRevs as $rev) {
            $revTier = normalizePriceTier($rev['price_tier'] ?? 'General');
            $itemsStmt->execute([intval($rev['id'])]);
            $noteTag = 'Auto-created by Revision ' . $rev['revision_no'];
            foreach ($itemsStmt->fetchAll(PDO::FETCH_ASSOC) as $ri) {
                $itmId = intval($ri['item_id']);
                $newP = floatval($ri['new_price']);
                $cid = !empty($ri['customer_id']) ? intval($ri['customer_id']) : null;
                $rowTier = !empty($ri['tier_key']) ? normalizePriceTier($ri['tier_key']) : ($revTier === 'All' ? 'General' : $revTier);
                if ($cid === null) {
                    if ($rowTier === 'General') {
                        $updItem->execute([$newP, $itmId, $company_id]);
                    } else {
                        $upsertTier->execute([$company_id, $rowTier, $itmId, $newP, $current_user]);
                    }
                } else {
                    $upsertCust->execute([$company_id, $cid, $itmId, $newP, $noteTag, $current_user]);
                }
            }
            $markActive->execute([intval($rev['id'])]);
        }
        $pdo->commit();
    } catch (Exception $eAct) {
        if ($pdo->inTransaction()) $pdo->rollBack();
    }
}

try {
    activateDueFutureRevisions($pdo, $company_id, $current_user);
    switch ($action) {

        // ==========================================
        // 1. GET METADATA (Brands, Categories, Customers, Next Rev No)
        // ==========================================
        case 'get_meta': {
            // Next Revision No (PR-00028 format)
            $stmt = $pdo->prepare("SELECT revision_no FROM price_revisions WHERE company_id = ? ORDER BY id DESC LIMIT 1");
            $stmt->execute([$company_id]);
            $lastRev = $stmt->fetchColumn();
            $nextRevNo = 'PR-00001';
            if ($lastRev && preg_match('/PR-(\d+)/', $lastRev, $m)) {
                $num = intval($m[1]) + 1;
                $nextRevNo = 'PR-' . str_pad($num, 5, '0', STR_PAD_LEFT);
            }

            // Brands
            $brandsStmt = $pdo->prepare("SELECT id, name FROM inv_brands WHERE company_id = ? ORDER BY name ASC");
            $brandsStmt->execute([$company_id]);
            $brands = $brandsStmt->fetchAll();

            // Categories
            $catsStmt = $pdo->prepare("SELECT id, name, COALESCE(category_type, '') as category_type FROM inv_main_categories WHERE company_id = ? ORDER BY name ASC");
            $catsStmt->execute([$company_id]);
            $categories = $catsStmt->fetchAll();

            // Customers (from coa_list with phone/email/price_tier from customers)
            $custStmt = $pdo->prepare("
                SELECT cl.id, cl.code, cl.name,
                       COALESCE(c.mobile, c.telephone, '') as phone,
                       COALESCE(c.email, '') as email,
                       CASE
                           WHEN c.price_tier IN ('Dealer', 'Wholesaler', 'Dealer / Wholesaler', 'Dealer/Wholesaler') THEN 'Dealer / Wholesaler'
                           WHEN c.price_tier = 'Retailer' THEN 'Retailer'
                           ELSE 'General'
                       END as price_tier
                FROM coa_list cl
                LEFT JOIN customers c ON cl.id = c.coa_list_id AND c.company_id = cl.company_id
                WHERE cl.company_id = ? 
                AND (
                    cl.sub_id IN (SELECT id FROM coa_sub WHERE main_id IN (SELECT id FROM coa_main WHERE code = '120'))
                    OR cl.code LIKE '120%'
                )
                ORDER BY cl.name ASC
            ");
            $custStmt->execute([$company_id]);
            $customers = $custStmt->fetchAll();

            // If empty, fetch from customers table
            if (empty($customers)) {
                $custStmt2 = $pdo->prepare("SELECT id, name, telephone as phone, email FROM customers WHERE company_id = ? ORDER BY name ASC");
                $custStmt2->execute([$company_id]);
                $customers = $custStmt2->fetchAll();
            }

            // Items (Quick lookup)
            $itemsStmt = $pdo->prepare("
                SELECT i.id, i.code, i.name, i.brand_id, b.name as brand_name, i.selling_price,
                       sc.main_id as category_id, c.name as category_name,
                       COALESCE(i.category_type, c.category_type, '') as category_type,
                       COALESCE(i.fitting_type, '') as fitting_type
                FROM inv_items i 
                LEFT JOIN inv_brands b ON i.brand_id = b.id 
                LEFT JOIN inv_sub_categories sc ON i.sub_id = sc.id
                LEFT JOIN inv_main_categories c ON sc.main_id = c.id
                WHERE i.company_id = ? AND (i.is_inactive = 0 OR i.is_inactive IS NULL)
                ORDER BY i.name ASC
            ");
            $itemsStmt->execute([$company_id]);
            $items = $itemsStmt->fetchAll();

            // Company details for Live Branded Header & Reports
            $compStmt = $pdo->prepare("SELECT id, name, address, phone, deals_in, email, website, ntn, gst, logo_data FROM companies WHERE id = ?");
            $compStmt->execute([$company_id]);
            $company = $compStmt->fetch(PDO::FETCH_ASSOC);
            if (!$company) {
                $compStmt2 = $pdo->query("SELECT id, name, address, phone, deals_in, email, website, ntn, gst, logo_data FROM companies ORDER BY id ASC LIMIT 1");
                $company = $compStmt2 ? $compStmt2->fetch(PDO::FETCH_ASSOC) : [];
            }

            $printAssets = [];
            try {
                $paStmt = $pdo->prepare("SELECT asset_key, image_data FROM price_list_print_assets WHERE company_id = ?");
                $paStmt->execute([$company_id]);
                foreach ($paStmt->fetchAll(PDO::FETCH_ASSOC) as $paRow) {
                    $printAssets[$paRow['asset_key']] = $paRow['image_data'];
                }
            } catch (Exception $ePa) {}

            echo json_encode([
                'status' => 'success',
                'next_revision_no' => $nextRevNo,
                'today' => date('Y-m-d'),
                'brands' => $brands,
                'categories' => $categories,
                'customers' => $customers,
                'items' => $items,
                'company' => $company,
                'print_assets' => $printAssets
            ]);
            break;
        }

        // ==========================================
        // 2. GET GENERAL PRICE LIST
        // ==========================================
        case 'get_general_price_list': {
            $cat_id = !empty($_GET['category_id']) ? intval($_GET['category_id']) : null;
            $brand_id = !empty($_GET['brand_id']) ? intval($_GET['brand_id']) : null;
            $search = trim($_GET['search'] ?? '');
            $tier = normalizePriceTier($_GET['tier'] ?? 'General');

            $query = "
                SELECT i.id, i.code, i.name, i.unit, i.purchase_price,
                       i.selling_price as general_price,
                       COALESCE(tip_r.price, i.selling_price) as retailer_price,
                       COALESCE(tip_dw.price, i.selling_price) as dealer_wholesaler_price,
                       COALESCE(i.discount_pct, 0) as general_discount_pct,
                       COALESCE(tip_r.discount_pct, i.discount_pct, 0) as retailer_discount_pct,
                       COALESCE(tip_dw.discount_pct, i.discount_pct, 0) as dealer_wholesaler_discount_pct,
                       CASE WHEN tip_r.id IS NOT NULL THEN 1 ELSE 0 END as has_retailer_override,
                       CASE WHEN tip_dw.id IS NOT NULL THEN 1 ELSE 0 END as has_dealer_wholesaler_override,
                       " . (
                           $tier === 'Retailer'
                           ? "COALESCE(tip_r.price, i.selling_price) as selling_price, COALESCE(tip_r.discount_pct, i.discount_pct, 0) as discount_pct, CASE WHEN tip_r.id IS NOT NULL THEN 1 ELSE 0 END as has_tier_override,"
                           : ($tier === 'Dealer / Wholesaler'
                               ? "COALESCE(tip_dw.price, i.selling_price) as selling_price, COALESCE(tip_dw.discount_pct, i.discount_pct, 0) as discount_pct, CASE WHEN tip_dw.id IS NOT NULL THEN 1 ELSE 0 END as has_tier_override,"
                               : "i.selling_price as selling_price, COALESCE(i.discount_pct, 0) as discount_pct, 1 as has_tier_override,")
                       ) . "
                       i.size, i.carton, i.qty_per_piece,
                       i.brand_id, i.class, i.unit_weight, i.length, i.pipe_length, i.length_unit, i.billing_mode,
                       COALESCE(NULLIF(i.carton, 0), NULLIF(CAST(i.qty_per_piece AS UNSIGNED), 0), 0) as pcs_per_carton,
                       i.fitting_type,
                       sc.id as sub_id, sc.name as sub_name, sc.image_path as sub_image,
                       b.name as brand_name, c.id as category_id, c.name as category_name, c.category_type, i.created_at as updated_at
                FROM inv_items i
                LEFT JOIN inv_brands b ON i.brand_id = b.id
                LEFT JOIN inv_sub_categories sc ON i.sub_id = sc.id
                LEFT JOIN inv_main_categories c ON sc.main_id = c.id
                LEFT JOIN tier_item_prices tip_r ON tip_r.company_id = i.company_id AND tip_r.tier_key = 'Retailer' AND tip_r.item_id = i.id
                LEFT JOIN tier_item_prices tip_dw ON tip_dw.company_id = i.company_id AND tip_dw.tier_key = 'Dealer / Wholesaler' AND tip_dw.item_id = i.id
                WHERE i.company_id = ? AND (i.is_inactive = 0 OR i.is_inactive IS NULL)
            ";
            $params = [$company_id];

            if ($cat_id) {
                $query .= " AND c.id = ?";
                $params[] = $cat_id;
            }
            if ($brand_id) {
                $query .= " AND i.brand_id = ?";
                $params[] = $brand_id;
            }
            if ($search !== '') {
                $query .= " AND (i.name LIKE ? OR i.code LIKE ? OR b.name LIKE ?)";
                $params[] = "%$search%";
                $params[] = "%$search%";
                $params[] = "%$search%";
            }

            $query .= " ORDER BY sc.name ASC, i.name ASC";
            $stmt = $pdo->prepare($query);
            $stmt->execute($params);
            $items = $stmt->fetchAll();

            // Fetch latest rate change / revision date (combining revisions + manual tier/general updates)
            $candidateDates = [];
            $revDateStmt = $pdo->prepare("SELECT MAX(effective_date) FROM price_revisions WHERE company_id = ? AND status = 'Active' AND COALESCE(NULLIF(price_tier, ''), 'General') = ?");
            $revDateStmt->execute([$company_id, $tier]);
            $revDt = $revDateStmt->fetchColumn();
            if ($revDt) $candidateDates[] = substr($revDt, 0, 10);

            if ($tier === 'General') {
                $genUpdSql = "
                    SELECT DATE(MAX(COALESCE(i.price_updated_at, i.created_at)))
                    FROM inv_items i
                    LEFT JOIN inv_sub_categories sc ON i.sub_id = sc.id
                    LEFT JOIN inv_main_categories c ON sc.main_id = c.id
                    WHERE i.company_id = ? AND (i.is_inactive = 0 OR i.is_inactive IS NULL)
                ";
                $genUpdParams = [$company_id];
                if ($cat_id) { $genUpdSql .= " AND c.id = ?"; $genUpdParams[] = $cat_id; }
                if ($brand_id) { $genUpdSql .= " AND i.brand_id = ?"; $genUpdParams[] = $brand_id; }
                $genUpdStmt = $pdo->prepare($genUpdSql);
                $genUpdStmt->execute($genUpdParams);
                $genDt = $genUpdStmt->fetchColumn();
                if ($genDt) $candidateDates[] = substr($genDt, 0, 10);
            } else {
                $tierUpdSql = "
                    SELECT DATE(MAX(tip.updated_at))
                    FROM tier_item_prices tip
                    INNER JOIN inv_items i ON tip.item_id = i.id
                    LEFT JOIN inv_sub_categories sc ON i.sub_id = sc.id
                    LEFT JOIN inv_main_categories c ON sc.main_id = c.id
                    WHERE tip.company_id = ? AND tip.tier_key = ?
                ";
                $tierUpdParams = [$company_id, $tier];
                if ($cat_id) { $tierUpdSql .= " AND c.id = ?"; $tierUpdParams[] = $cat_id; }
                if ($brand_id) { $tierUpdSql .= " AND i.brand_id = ?"; $tierUpdParams[] = $brand_id; }
                $tierUpdStmt = $pdo->prepare($tierUpdSql);
                $tierUpdStmt->execute($tierUpdParams);
                $tierDt = $tierUpdStmt->fetchColumn();
                if ($tierDt) {
                    $candidateDates[] = substr($tierDt, 0, 10);
                } elseif (empty($candidateDates)) {
                    $genFallback = $pdo->prepare("SELECT DATE(MAX(COALESCE(price_updated_at, created_at))) FROM inv_items WHERE company_id = ?");
                    $genFallback->execute([$company_id]);
                    $fbDt = $genFallback->fetchColumn();
                    if ($fbDt) $candidateDates[] = substr($fbDt, 0, 10);
                }
            }
            $rateDate = !empty($candidateDates) ? max($candidateDates) : date('Y-m-d');

            echo json_encode([
                'status' => 'success',
                'tier' => $tier,
                'items' => $items,
                'count' => count($items),
                'latest_rate_date' => $rateDate
            ]);
            break;
        }

        // ==========================================
        // 3. GET CUSTOMER PRICE LIST
        // ==========================================
        case 'get_customer_price_list': {
            $customer_id = !empty($_GET['customer_id']) ? intval($_GET['customer_id']) : null;
            $item_id = !empty($_GET['item_id']) ? intval($_GET['item_id']) : null;
            $brand_id = !empty($_GET['brand_id']) ? intval($_GET['brand_id']) : null;

            $query = "
                SELECT cip.id, cip.customer_id, cl.name as customer_name, cl.code as customer_code,
                       COALESCE(cust.mobile, cust.telephone, '') as customer_phone,
                       COALESCE(cust.email, '') as customer_email,
                       cip.item_id, i.code as item_code, i.name as item_name, i.unit,
                       i.size, i.carton, i.qty_per_piece,
                       i.brand_id, i.class, i.unit_weight, i.length, i.pipe_length, i.length_unit, i.billing_mode,
                       COALESCE(NULLIF(i.carton, 0), NULLIF(CAST(i.qty_per_piece AS UNSIGNED), 0), 0) as pcs_per_carton,
                       i.fitting_type,
                       sc.id as sub_id, sc.name as sub_name, sc.image_path as sub_image,
                       b.name as brand_name, c.id as category_id, c.name as category_name, c.category_type,
                       i.selling_price as general_price, cip.custom_price,
                       COALESCE(i.discount_pct, 0) as general_discount_pct,
                       COALESCE(cip.discount_pct, 0) as custom_discount_pct,
                       (cip.custom_price - i.selling_price) as diff_amount,
                       cip.updated_at, cip.notes
                FROM customer_item_prices cip
                INNER JOIN inv_items i ON cip.item_id = i.id
                LEFT JOIN inv_brands b ON i.brand_id = b.id
                LEFT JOIN inv_sub_categories sc ON i.sub_id = sc.id
                LEFT JOIN inv_main_categories c ON sc.main_id = c.id
                INNER JOIN coa_list cl ON cip.customer_id = cl.id
                LEFT JOIN customers cust ON cl.id = cust.coa_list_id AND cust.company_id = cip.company_id
                WHERE cip.company_id = ?
            ";
            $params = [$company_id];

            if ($customer_id) {
                $query .= " AND cip.customer_id = ?";
                $params[] = $customer_id;
            }
            if ($item_id) {
                $query .= " AND cip.item_id = ?";
                $params[] = $item_id;
            }
            if ($brand_id) {
                $query .= " AND i.brand_id = ?";
                $params[] = $brand_id;
            }

            $query .= " ORDER BY cl.name ASC, i.name ASC";
            $stmt = $pdo->prepare($query);
            $stmt->execute($params);
            $custom_prices = $stmt->fetchAll();

            $custDateSql = "SELECT MAX(cip.updated_at) FROM customer_item_prices cip INNER JOIN inv_items i ON cip.item_id = i.id WHERE cip.company_id = ?";
            $custDateParams = [$company_id];
            if ($customer_id) { $custDateSql .= " AND cip.customer_id = ?"; $custDateParams[] = $customer_id; }
            if ($brand_id) { $custDateSql .= " AND i.brand_id = ?"; $custDateParams[] = $brand_id; }
            $custDateStmt = $pdo->prepare($custDateSql);
            $custDateStmt->execute($custDateParams);
            $latestCustRateDate = $custDateStmt->fetchColumn();
            $rateDate = $latestCustRateDate ? substr($latestCustRateDate, 0, 10) : date('Y-m-d');

            // Resolve customer price_tier + effective prices (Priority: Custom > Tier > General)
            $customerPriceTier = 'General';
            $effectivePrices = [];
            if ($customer_id) {
                $tStmt = $pdo->prepare("SELECT COALESCE(NULLIF(price_tier, ''), 'General') FROM customers WHERE coa_list_id = ? AND company_id = ? LIMIT 1");
                $tStmt->execute([$customer_id, $company_id]);
                $customerPriceTier = normalizePriceTier($tStmt->fetchColumn() ?: 'General');

                $effMap = [];
                // 1. Seed General items that have a default discount_pct > 0
                $genDiscStmt = $pdo->prepare("SELECT id, selling_price, COALESCE(discount_pct, 0) as discount_pct FROM inv_items WHERE company_id = ? AND (is_inactive = 0 OR is_inactive IS NULL) AND COALESCE(discount_pct, 0) > 0");
                $genDiscStmt->execute([$company_id]);
                foreach ($genDiscStmt->fetchAll(PDO::FETCH_ASSOC) as $gd) {
                    $iid = intval($gd['id']);
                    $effMap[$iid] = [
                        'item_id' => $iid,
                        'effective_price' => floatval($gd['selling_price']),
                        'effective_discount_pct' => floatval($gd['discount_pct']),
                        'source' => 'general',
                        'price_tier' => $customerPriceTier
                    ];
                }

                // 2. Overlay Tier prices & discounts
                if ($customerPriceTier !== 'General') {
                    $tpStmt = $pdo->prepare("SELECT item_id, price, COALESCE(discount_pct, 0) as discount_pct FROM tier_item_prices WHERE company_id = ? AND tier_key = ?");
                    $tpStmt->execute([$company_id, $customerPriceTier]);
                    foreach ($tpStmt->fetchAll(PDO::FETCH_ASSOC) as $tp) {
                        $iid = intval($tp['item_id']);
                        $baseDisc = isset($effMap[$iid]) ? floatval($effMap[$iid]['effective_discount_pct']) : 0;
                        $tierDisc = floatval($tp['discount_pct'] ?? 0);
                        $effMap[$iid] = [
                            'item_id' => $iid,
                            'effective_price' => floatval($tp['price']),
                            'effective_discount_pct' => ($tierDisc > 0 ? $tierDisc : $baseDisc),
                            'source' => 'tier',
                            'price_tier' => $customerPriceTier
                        ];
                    }
                }

                // 3. Overlay Customer Custom prices & discounts
                foreach ($custom_prices as $cp) {
                    $iid = intval($cp['item_id']);
                    $custPrice = floatval($cp['custom_price']);
                    $custDisc = floatval($cp['custom_discount_pct'] ?? 0);
                    $prevPrice = isset($effMap[$iid]) ? floatval($effMap[$iid]['effective_price']) : floatval($cp['general_price'] ?? 0);
                    $prevDisc = isset($effMap[$iid]) ? floatval($effMap[$iid]['effective_discount_pct']) : floatval($cp['general_discount_pct'] ?? 0);
                    $effMap[$iid] = [
                        'item_id' => $iid,
                        'effective_price' => ($custPrice > 0 ? $custPrice : $prevPrice),
                        'effective_discount_pct' => ($custDisc > 0 ? $custDisc : $prevDisc),
                        'source' => 'custom',
                        'price_tier' => $customerPriceTier
                    ];
                }
                $effectivePrices = array_values($effMap);
            }

            echo json_encode([
                'status' => 'success',
                'customer_price_tier' => $customerPriceTier,
                'customer_prices' => $custom_prices,
                'effective_prices' => $effectivePrices,
                'count' => count($custom_prices),
                'latest_rate_date' => $rateDate
            ]);
            break;
        }

        // ==========================================
        // 3.5. SAVE / UPDATE ITEM RATES (GENERAL / WHOLESALER / DEALER)
        // ==========================================
        case 'save_item_rates': {
            $input = json_decode(file_get_contents('php://input'), true) ?? $_POST;
            $auth = verifyAdminAuthorization($pdo, $company_id, $input['admin_password'] ?? '');
            if (!$auth['ok']) {
                echo json_encode(['status' => 'error', 'auth_failed' => true, 'message' => $auth['message']]);
                break;
            }
            $authAdmin = $auth['admin_user'] ?? $current_user;
            $tier = normalizePriceTier($input['tier'] ?? 'General');
            $items = $input['items'] ?? [];
            if (!empty($input['item_id'])) {
                $items = [[
                    'item_id' => intval($input['item_id']),
                    'purchase_price' => floatval($input['purchase_price'] ?? 0),
                    'selling_price' => floatval($input['selling_price'] ?? 0),
                    'discount_pct' => floatval($input['discount_pct'] ?? 0)
                ]];
            }

            if (empty($items)) {
                echo json_encode(['status' => 'error', 'message' => 'No items provided to update']);
                break;
            }

            $stmtGen = $pdo->prepare("UPDATE inv_items SET purchase_price = ?, selling_price = ?, discount_pct = ?, price_updated_at = NOW() WHERE id = ? AND company_id = ?");
            $stmtPur = $pdo->prepare("UPDATE inv_items SET purchase_price = ? WHERE id = ? AND company_id = ?");
            $stmtTier = $pdo->prepare("
                INSERT INTO tier_item_prices (company_id, tier_key, item_id, price, discount_pct, updated_by)
                VALUES (?, ?, ?, ?, ?, ?)
                ON DUPLICATE KEY UPDATE price = VALUES(price), discount_pct = VALUES(discount_pct), updated_by = VALUES(updated_by)
            ");
            $updatedCount = 0;
            foreach ($items as $it) {
                $itemId = intval($it['item_id'] ?? 0);
                $purPrice = floatval($it['purchase_price'] ?? 0);
                $selPrice = floatval($it['selling_price'] ?? 0);
                $discPct = max(0, min(100, floatval($it['discount_pct'] ?? 0)));
                if ($itemId > 0) {
                    if ($tier === 'General') {
                        $stmtGen->execute([$purPrice, $selPrice, $discPct, $itemId, $company_id]);
                    } else {
                        $stmtPur->execute([$purPrice, $itemId, $company_id]);
                        $stmtTier->execute([$company_id, $tier, $itemId, $selPrice, $discPct, $current_user]);
                    }
                    $updatedCount++;
                }
            }

            if (function_exists('logActivity')) {
                logActivity('Price Management', "Update $tier Item Rates", "$updatedCount items", "Updated $tier rates for $updatedCount items (Authorized by Admin: $authAdmin)");
            }

            echo json_encode([
                'status' => 'success',
                'tier' => $tier,
                'message' => "$tier rates updated successfully for $updatedCount item(s)!",
                'updated_count' => $updatedCount
            ]);
            break;
        }

        // ==========================================
        // 4. SAVE / UPDATE SINGLE OR BULK (BRAND) CUSTOMER PRICE
        // ==========================================
        case 'save_customer_price': {
            $data = json_decode(file_get_contents('php://input'), true) ?? $_POST;
            $auth = verifyAdminAuthorization($pdo, $company_id, $data['admin_password'] ?? '');
            if (!$auth['ok']) {
                echo json_encode(['status' => 'error', 'auth_failed' => true, 'message' => $auth['message']]);
                break;
            }
            $cust_id = intval($data['customer_id'] ?? 0);
            $mode = trim($data['mode'] ?? 'item');
            $custom_price = floatval($data['custom_price'] ?? 0);
            $custom_discount_pct = max(0, min(100, floatval($data['discount_pct'] ?? 0)));
            $notes = trim($data['notes'] ?? '');

            if (!$cust_id) {
                echo json_encode(['status' => 'error', 'message' => 'Customer is required']);
                break;
            }

            if ($mode === 'brand' || $mode === 'multi_brand') {
                $brandsList = [];
                if (!empty($data['brands']) && is_array($data['brands'])) {
                    $brandsList = $data['brands'];
                } elseif (!empty($data['brand_id'])) {
                    $brandsList[] = [
                        'brand_id' => intval($data['brand_id']),
                        'custom_price' => floatval($data['custom_price'] ?? 0),
                        'discount_pct' => $custom_discount_pct,
                        'notes' => trim($data['notes'] ?? '')
                    ];
                }

                if (empty($brandsList)) {
                    echo json_encode(['status' => 'error', 'message' => 'At least one brand is required for brand-wise pricing']);
                    break;
                }

                $pdo->beginTransaction();
                try {
                    $totalItemsUpdated = 0;
                    $brandsCount = 0;
                    $insertStmt = $pdo->prepare("
                        INSERT INTO customer_item_prices (company_id, customer_id, item_id, custom_price, discount_pct, notes, updated_by)
                        VALUES (?, ?, ?, ?, ?, ?, ?)
                        ON DUPLICATE KEY UPDATE custom_price = VALUES(custom_price), discount_pct = VALUES(discount_pct), notes = VALUES(notes), updated_by = VALUES(updated_by)
                    ");

                    foreach ($brandsList as $bEntry) {
                        $bId = intval($bEntry['brand_id'] ?? 0);
                        $bPrice = floatval($bEntry['custom_price'] ?? 0);
                        $bDisc = max(0, min(100, floatval($bEntry['discount_pct'] ?? $custom_discount_pct)));
                        $bNotes = trim($bEntry['notes'] ?? $notes);
                        if (!$bId) continue;

                        $itemsStmt = $pdo->prepare("
                            SELECT id FROM inv_items 
                            WHERE brand_id = ? AND company_id = ? AND (is_inactive = 0 OR is_inactive IS NULL)
                        ");
                        $itemsStmt->execute([$bId, $company_id]);
                        $brandItems = $itemsStmt->fetchAll(PDO::FETCH_COLUMN);

                        foreach ($brandItems as $bItemId) {
                            $insertStmt->execute([$company_id, $cust_id, $bItemId, $bPrice, $bDisc, $bNotes, $current_user]);
                            $totalItemsUpdated++;
                        }
                        $brandsCount++;
                    }

                    $pdo->commit();

                    if (function_exists('logActivity')) {
                        logActivity('Price Management', 'Set Multi-Brand Customer Price', "Customer $cust_id", "Set custom price for $brandsCount brand(s), $totalItemsUpdated total items");
                    }

                    echo json_encode([
                        'status' => 'success', 
                        'message' => "Successfully set custom price for $brandsCount brand(s) ($totalItemsUpdated total items)!"
                    ]);
                } catch (Exception $e) {
                    if ($pdo->inTransaction()) {
                        $pdo->rollBack();
                    }
                    echo json_encode(['status' => 'error', 'message' => 'Database error: ' . $e->getMessage()]);
                }
                break;
            } else {
                // By Item (Single Item)
                $item_id = intval($data['item_id'] ?? 0);
                if (!$item_id) {
                    echo json_encode(['status' => 'error', 'message' => 'Customer and Item are required']);
                    break;
                }

                $stmt = $pdo->prepare("
                    INSERT INTO customer_item_prices (company_id, customer_id, item_id, custom_price, discount_pct, notes, updated_by)
                    VALUES (?, ?, ?, ?, ?, ?, ?)
                    ON DUPLICATE KEY UPDATE custom_price = VALUES(custom_price), discount_pct = VALUES(discount_pct), notes = VALUES(notes), updated_by = VALUES(updated_by)
                ");
                $stmt->execute([$company_id, $cust_id, $item_id, $custom_price, $custom_discount_pct, $notes, $current_user]);

                if (function_exists('logActivity')) {
                    logActivity('Price Management', 'Set Customer Custom Price', "Customer $cust_id, Item $item_id", "Custom price set to $custom_price");
                }

                echo json_encode(['status' => 'success', 'message' => 'Customer customized price saved successfully']);
                break;
            }
        }

        // ==========================================
        // 4b. DELETE / REMOVE CUSTOMER CUSTOM BRAND OR ITEM RATE (REVERT TO TIER/GENERAL)
        // ==========================================
        case 'delete_customer_price': {
            $data = json_decode(file_get_contents('php://input'), true) ?? $_POST;
            $auth = verifyAdminAuthorization($pdo, $company_id, $data['admin_password'] ?? '');
            if (!$auth['ok']) {
                echo json_encode(['status' => 'error', 'auth_failed' => true, 'message' => $auth['message']]);
                break;
            }
            $cust_id = intval($data['customer_id'] ?? 0);
            $mode = trim($data['mode'] ?? 'item');
            $brand_id = intval($data['brand_id'] ?? 0);
            $item_id = intval($data['item_id'] ?? 0);

            if (!$cust_id) {
                echo json_encode(['status' => 'error', 'message' => 'Customer is required']);
                break;
            }

            if ($mode === 'brand') {
                if ($brand_id > 0) {
                    $delStmt = $pdo->prepare("
                        DELETE cip FROM customer_item_prices cip
                        INNER JOIN inv_items i ON cip.item_id = i.id
                        WHERE cip.company_id = ? AND cip.customer_id = ? AND i.brand_id = ?
                    ");
                    $delStmt->execute([$company_id, $cust_id, $brand_id]);
                } else {
                    $delStmt = $pdo->prepare("
                        DELETE cip FROM customer_item_prices cip
                        INNER JOIN inv_items i ON cip.item_id = i.id
                        WHERE cip.company_id = ? AND cip.customer_id = ? AND (i.brand_id IS NULL OR i.brand_id = 0)
                    ");
                    $delStmt->execute([$company_id, $cust_id]);
                }
                $deleted = $delStmt->rowCount();
                if (function_exists('logActivity')) {
                    logActivity('Price Management', 'Remove Customer Brand Price', "Customer $cust_id, Brand $brand_id", "Removed $deleted custom item rate(s) - reverted to Tier/General rate");
                }
                echo json_encode([
                    'status' => 'success',
                    'deleted_count' => $deleted,
                    'message' => "Removed $deleted custom rate(s) for this brand. Customer will now use their assigned Price Tier / General Price List."
                ]);
            } else {
                if (!$item_id) {
                    echo json_encode(['status' => 'error', 'message' => 'Item is required']);
                    break;
                }
                $delStmt = $pdo->prepare("DELETE FROM customer_item_prices WHERE company_id = ? AND customer_id = ? AND item_id = ?");
                $delStmt->execute([$company_id, $cust_id, $item_id]);
                $deleted = $delStmt->rowCount();
                if (function_exists('logActivity')) {
                    logActivity('Price Management', 'Remove Customer Item Price', "Customer $cust_id, Item $item_id", "Removed custom item rate ($deleted row) - reverted to Tier/General rate");
                }
                echo json_encode([
                    'status' => 'success',
                    'deleted_count' => $deleted,
                    'message' => 'Custom rate removed for this item. Customer will now use their assigned Price Tier / General Price List.'
                ]);
            }
            break;
        }

        // ==========================================
        // 5. CALCULATE PRICE REVISION PREVIEW
        // ==========================================
        case 'calculate_preview': {
            $input = json_decode(file_get_contents('php://input'), true) ?? $_POST;

            $adjustment_type = $input['adjustment_type'] ?? 'Increase'; // Increase / Decrease
            $apply_to = $input['apply_to'] ?? 'All Customers';         // All Customers / Selected Customers
            $price_tier = normalizePriceTier($input['price_tier'] ?? 'General');
            $category_id = !empty($input['category_id']) ? intval($input['category_id']) : null;
            $brand_id = !empty($input['brand_id']) ? intval($input['brand_id']) : null;
            $item_id = !empty($input['item_id']) ? intval($input['item_id']) : null;
            $customer_id = !empty($input['customer_id']) ? intval($input['customer_id']) : null;
            $method = $input['adjustment_method'] ?? 'Fixed';           // Fixed / Percentage
            $value = floatval($input['adjustment_value'] ?? 0);
            $brand_adjustments = $input['brand_adjustments'] ?? [];      // Array: [{brand_id: 1, method: 'Fixed', value: 5, enabled: true}]

            // Index brand adjustments by brand_id for quick lookup
            $brand_rules = [];
            if (is_array($brand_adjustments)) {
                foreach ($brand_adjustments as $ba) {
                    if (!empty($ba['enabled']) && !empty($ba['brand_id'])) {
                        $brand_rules[intval($ba['brand_id'])] = [
                            'method' => $ba['method'] ?? 'Fixed',
                            'value' => floatval($ba['value'] ?? 0)
                        ];
                    }
                }
            }

            $enabledBrandIds = array_keys($brand_rules);

            // Query targeted items
            $itemSql = "
                SELECT i.id, i.code, i.name, i.brand_id, b.name as brand_name, i.selling_price
                FROM inv_items i
                LEFT JOIN inv_brands b ON i.brand_id = b.id
                LEFT JOIN inv_sub_categories sc ON i.sub_id = sc.id
                LEFT JOIN inv_main_categories c ON sc.main_id = c.id
                WHERE i.company_id = ? AND (i.is_inactive = 0 OR i.is_inactive IS NULL)
            ";
            $itemParams = [$company_id];

            if ($item_id) {
                $itemSql .= " AND i.id = ?";
                $itemParams[] = $item_id;
            } elseif ($brand_id) {
                $itemSql .= " AND i.brand_id = ?";
                $itemParams[] = $brand_id;
            } elseif (!empty($enabledBrandIds)) {
                $inBrands = implode(',', array_fill(0, count($enabledBrandIds), '?'));
                $itemSql .= " AND i.brand_id IN ($inBrands)";
                foreach ($enabledBrandIds as $ebid) {
                    $itemParams[] = $ebid;
                }
            }

            if ($category_id) {
                $itemSql .= " AND c.id = ?";
                $itemParams[] = $category_id;
            }

            $itemSql .= " ORDER BY i.name ASC";
            $stmt = $pdo->prepare($itemSql);
            $stmt->execute($itemParams);
            $targetItems = $stmt->fetchAll();

            // Fetch key sample customers for the preview columns (or selected customer)
            $sampleCustSql = "
                SELECT cl.id, cl.code, cl.name 
                FROM coa_list cl
                WHERE cl.company_id = ? 
                AND (
                    cl.sub_id IN (SELECT id FROM coa_sub WHERE main_id IN (SELECT id FROM coa_main WHERE code = '120'))
                    OR cl.code LIKE '120%'
                )
            ";
            $sampleCustParams = [$company_id];
            if ($customer_id) {
                $sampleCustSql .= " AND cl.id = ?";
                $sampleCustParams[] = $customer_id;
            }
            $sampleCustSql .= " ORDER BY cl.id ASC LIMIT 5";
            $cStmt = $pdo->prepare($sampleCustSql);
            $cStmt->execute($sampleCustParams);
            $sampleCustomers = $cStmt->fetchAll();

            // Total count of customers in system
            $totCustStmt = $pdo->prepare("
                SELECT COUNT(*) FROM coa_list 
                WHERE company_id = ? 
                AND (sub_id IN (SELECT id FROM coa_sub WHERE main_id IN (SELECT id FROM coa_main WHERE code = '120')) OR code LIKE '120%')
            ");
            $totCustStmt->execute([$company_id]);
            $totalCustomerCount = intval($totCustStmt->fetchColumn()) ?: 1;
            if ($customer_id) $totalCustomerCount = 1;

            // Fetch all existing customer custom rates for these items
            $itemIds = array_column($targetItems, 'id');
            $customRateMap = []; // [item_id][customer_id] => custom_price
            if (!empty($itemIds)) {
                $inQuery = implode(',', array_fill(0, count($itemIds), '?'));
                $crStmt = $pdo->prepare("SELECT item_id, customer_id, custom_price FROM customer_item_prices WHERE company_id = ? AND item_id IN ($inQuery)");
                $crStmt->execute(array_merge([$company_id], $itemIds));
                while ($row = $crStmt->fetch()) {
                    $customRateMap[$row['item_id']][$row['customer_id']] = floatval($row['custom_price']);
                }
            }

            // Fetch tier prices if revising Retailer, Dealer / Wholesaler, or All tiers
            $tierRateMap = []; // [tier_key][item_id] => price
            if ($price_tier !== 'General' && !empty($itemIds)) {
                $inTierQuery = implode(',', array_fill(0, count($itemIds), '?'));
                if ($price_tier === 'All') {
                    $trStmt = $pdo->prepare("SELECT tier_key, item_id, price FROM tier_item_prices WHERE company_id = ? AND item_id IN ($inTierQuery)");
                    $trStmt->execute(array_merge([$company_id], $itemIds));
                } else {
                    $trStmt = $pdo->prepare("SELECT tier_key, item_id, price FROM tier_item_prices WHERE company_id = ? AND tier_key = ? AND item_id IN ($inTierQuery)");
                    $trStmt->execute(array_merge([$company_id, $price_tier], $itemIds));
                }
                while ($tRow = $trStmt->fetch(PDO::FETCH_ASSOC)) {
                    $tk = normalizePriceTier($tRow['tier_key']);
                    $tierRateMap[$tk][intval($tRow['item_id'])] = floatval($tRow['price']);
                }
            }

            $targetTiers = getTargetTiers($price_tier);
            $previewRows = [];
            $totalIncRs = 0;
            $totalIncPct = 0;

            foreach ($targetItems as $idx => $item) {
                $itmId = intval($item['id']);
                $bId = intval($item['brand_id']);
                $baseGenPrice = floatval($item['selling_price']);

                // If specific brand rules are provided, skip items of unselected brands
                if (!empty($enabledBrandIds) && !isset($brand_rules[$bId])) {
                    continue;
                }

                // Determine adjustment method & value for this item
                $useMethod = $method;
                $useValue = $value;
                if (isset($brand_rules[$bId])) {
                    $useMethod = $brand_rules[$bId]['method'];
                    $useValue = $brand_rules[$bId]['value'];
                }

                // Compute old/new rates for target tier(s)
                $tierRates = [];
                $itemDeltaSum = 0.0;
                $itemPctSum = 0.0;
                foreach ($targetTiers as $tk) {
                    $oldT = ($tk === 'General') ? $baseGenPrice : ($tierRateMap[$tk][$itmId] ?? $baseGenPrice);
                    $newT = computeAdjustedPrice($oldT, $useMethod, $useValue, $adjustment_type);
                    $dT = $newT - $oldT;
                    $tierRates[$tk] = ['old' => $oldT, 'new' => $newT, 'delta' => $dT];
                    $itemDeltaSum += $dT;
                    if ($oldT > 0) $itemPctSum += ($dT / $oldT) * 100.0;
                }
                $tierCnt = max(1, count($targetTiers));
                $totalIncRs += ($itemDeltaSum / $tierCnt);
                $totalIncPct += ($itemPctSum / $tierCnt);

                $primaryTier = ($price_tier === 'All') ? 'General' : $price_tier;
                $oldGeneralPrice = $tierRates[$primaryTier]['old'];
                $newGeneralPrice = $tierRates[$primaryTier]['new'];
                $actualDelta     = $tierRates[$primaryTier]['delta'];

                // Calculate for preview customers
                $custPreview = [];
                foreach ($sampleCustomers as $c) {
                    $cid = intval($c['id']);
                    // If customer has customized price, use it; else base on general/tier price
                    $oldCustPrice = isset($customRateMap[$itmId][$cid]) ? $customRateMap[$itmId][$cid] : $oldGeneralPrice;
                    $newCustPrice = computeAdjustedPrice($oldCustPrice, $useMethod, $useValue, $adjustment_type);

                    $custPreview[] = [
                        'customer_id' => $cid,
                        'customer_name' => $c['name'],
                        'old_price' => $oldCustPrice,
                        'new_price' => $newCustPrice,
                        'display' => number_format($oldCustPrice, 2) . ' -> ' . number_format($newCustPrice, 2)
                    ];
                }

                $previewRows[] = [
                    'seq' => count($previewRows) + 1,
                    'item_id' => $itmId,
                    'item_code' => $item['code'],
                    'item_name' => $item['name'],
                    'brand_id' => $bId,
                    'brand_name' => $item['brand_name'] ?: 'General',
                    'old_general_rate' => $oldGeneralPrice,
                    'new_general_rate' => $newGeneralPrice,
                    'old_retailer_rate' => $tierRates['Retailer']['old'] ?? null,
                    'new_retailer_rate' => $tierRates['Retailer']['new'] ?? null,
                    'old_dealer_rate' => $tierRates['Dealer / Wholesaler']['old'] ?? null,
                    'new_dealer_rate' => $tierRates['Dealer / Wholesaler']['new'] ?? null,
                    'adjustment_value' => $actualDelta,
                    'customer_previews' => $custPreview
                ];
            }

            $itemsCount = count($previewRows);
            $avgIncRs = $itemsCount > 0 ? round($totalIncRs / $itemsCount, 2) : 0;
            $avgIncPct = $itemsCount > 0 ? round($totalIncPct / $itemsCount, 2) : 0;

            echo json_encode([
                'status' => 'success',
                'price_tier' => $price_tier,
                'summary' => [
                    'total_items' => $itemsCount,
                    'total_customers' => $totalCustomerCount,
                    'avg_increase_rs' => $avgIncRs,
                    'avg_increase_pct' => $avgIncPct,
                    'adjustment_type' => $adjustment_type,
                    'adjustment_method' => $method,
                    'adjustment_value' => $value,
                    'price_tier' => $price_tier
                ],
                'sample_customers' => $sampleCustomers,
                'preview_rows' => $previewRows
            ]);
            break;
        }

        // ==========================================
        // 6. APPLY PRICE REVISION (COMMITTING CHANGES)
        // ==========================================
        case 'apply_revision': {
            $input = json_decode(file_get_contents('php://input'), true) ?? $_POST;
            $auth = verifyAdminAuthorization($pdo, $company_id, $input['admin_password'] ?? '');
            if (!$auth['ok']) {
                echo json_encode(['status' => 'error', 'auth_failed' => true, 'message' => $auth['message']]);
                break;
            }

            $rev_no = trim($input['revision_no'] ?? '');
            $rev_date = $input['revision_date'] ?? date('Y-m-d');
            $eff_date = $input['effective_date'] ?? date('Y-m-d');
            $adj_type = $input['adjustment_type'] ?? 'Increase';
            $apply_to = $input['apply_to'] ?? 'All Customers';
            $price_tier = normalizePriceTier($input['price_tier'] ?? 'General');
            $cat_id = !empty($input['category_id']) ? intval($input['category_id']) : null;
            $brand_id = !empty($input['brand_id']) ? intval($input['brand_id']) : null;
            $item_id = !empty($input['item_id']) ? intval($input['item_id']) : null;
            $customer_id = !empty($input['customer_id']) ? intval($input['customer_id']) : null;
            $method = $input['adjustment_method'] ?? 'Fixed';
            $value = floatval($input['adjustment_value'] ?? 0);
            $brand_adjustments = $input['brand_adjustments'] ?? [];
            $remarks = trim($input['remarks'] ?? '');

            if (!$rev_no) {
                echo json_encode(['status' => 'error', 'message' => 'Revision Number is required']);
                break;
            }

            // Check duplicate revision number
            $chk = $pdo->prepare("SELECT id FROM price_revisions WHERE company_id = ? AND revision_no = ?");
            $chk->execute([$company_id, $rev_no]);
            if ($chk->fetch()) {
                echo json_encode(['status' => 'error', 'message' => "Revision Number '$rev_no' already exists! Duplicate revisions are prevented."]);
                break;
            }

            // Status is Future if eff_date > today, otherwise Active
            $today = date('Y-m-d');
            $status = ($eff_date > $today) ? 'Future' : 'Active';

            // Begin Transaction
            $pdo->beginTransaction();

            // Brand adjustments map
            $brand_rules = [];
            if (is_array($brand_adjustments)) {
                foreach ($brand_adjustments as $ba) {
                    if (!empty($ba['enabled']) && !empty($ba['brand_id'])) {
                        $brand_rules[intval($ba['brand_id'])] = [
                            'method' => $ba['method'] ?? 'Fixed',
                            'value' => floatval($ba['value'] ?? 0)
                        ];
                    }
                }
            }

            $enabledBrandIds = array_keys($brand_rules);

            // Query targeted items
            $itemSql = "
                SELECT i.id, i.code, i.name, i.brand_id, i.selling_price
                FROM inv_items i
                LEFT JOIN inv_sub_categories sc ON i.sub_id = sc.id
                LEFT JOIN inv_main_categories c ON sc.main_id = c.id
                WHERE i.company_id = ? AND (i.is_inactive = 0 OR i.is_inactive IS NULL)
            ";
            $itemParams = [$company_id];
            if ($item_id) {
                $itemSql .= " AND i.id = ?";
                $itemParams[] = $item_id;
            } elseif ($brand_id) {
                $itemSql .= " AND i.brand_id = ?";
                $itemParams[] = $brand_id;
            } elseif (!empty($enabledBrandIds)) {
                $inBrands = implode(',', array_fill(0, count($enabledBrandIds), '?'));
                $itemSql .= " AND i.brand_id IN ($inBrands)";
                foreach ($enabledBrandIds as $ebid) {
                    $itemParams[] = $ebid;
                }
            }
            if ($cat_id) {
                $itemSql .= " AND c.id = ?";
                $itemParams[] = $cat_id;
            }

            $stmt = $pdo->prepare($itemSql);
            $stmt->execute($itemParams);
            $targetItems = $stmt->fetchAll();

            if (empty($targetItems)) {
                $pdo->rollBack();
                echo json_encode(['status' => 'error', 'message' => 'No items match the selected criteria']);
                break;
            }

            // Total customers count
            $totCustStmt = $pdo->prepare("
                SELECT COUNT(*) FROM coa_list 
                WHERE company_id = ? 
                AND (sub_id IN (SELECT id FROM coa_sub WHERE main_id IN (SELECT id FROM coa_main WHERE code = '120')) OR code LIKE '120%')
            ");
            $totCustStmt->execute([$company_id]);
            $totalCustomerCount = intval($totCustStmt->fetchColumn()) ?: 1;
            if ($customer_id) $totalCustomerCount = 1;

            // Fetch existing custom rates
            $itemIds = array_column($targetItems, 'id');
            $inQuery = implode(',', array_fill(0, count($itemIds), '?'));
            $crStmt = $pdo->prepare("SELECT id, item_id, customer_id, custom_price FROM customer_item_prices WHERE company_id = ? AND item_id IN ($inQuery)");
            $crStmt->execute(array_merge([$company_id], $itemIds));
            $existingCustomRates = $crStmt->fetchAll();

            // Group custom rates by item_id
            $customByItem = [];
            foreach ($existingCustomRates as $cr) {
                $customByItem[$cr['item_id']][] = $cr;
            }

            // Existing tier rates when applying revision to Retailer, Dealer / Wholesaler, or All tiers
            $tierRateMap = []; // [tier_key][item_id] => price
            if ($price_tier !== 'General' && !empty($itemIds)) {
                if ($price_tier === 'All') {
                    $trStmt = $pdo->prepare("SELECT tier_key, item_id, price FROM tier_item_prices WHERE company_id = ? AND item_id IN ($inQuery)");
                    $trStmt->execute(array_merge([$company_id], $itemIds));
                } else {
                    $trStmt = $pdo->prepare("SELECT tier_key, item_id, price FROM tier_item_prices WHERE company_id = ? AND tier_key = ? AND item_id IN ($inQuery)");
                    $trStmt->execute(array_merge([$company_id, $price_tier], $itemIds));
                }
                foreach ($trStmt->fetchAll(PDO::FETCH_ASSOC) as $tr) {
                    $tk = normalizePriceTier($tr['tier_key']);
                    $tierRateMap[$tk][intval($tr['item_id'])] = floatval($tr['price']);
                }
            }

            $targetTiers = getTargetTiers($price_tier);
            $processedItemsCount = 0;
            $totalIncRs = 0;
            $totalIncPct = 0;

            // Prepare revision master insert
            $insRev = $pdo->prepare("
                INSERT INTO price_revisions 
                (company_id, revision_no, revision_date, effective_date, adjustment_type, apply_to, price_tier, category_id, brand_id, item_id, customer_id, adjustment_method, adjustment_value, brand_adjustments_json, total_items_affected, total_customers_affected, avg_increase_rs, avg_increase_pct, remarks, status, created_by)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ");
            $insRev->execute([
                $company_id, $rev_no, $rev_date, $eff_date, $adj_type, $apply_to, $price_tier, $cat_id, $brand_id, $item_id, $customer_id,
                $method, $value, !empty($brand_rules) ? json_encode($brand_adjustments) : null,
                0, $totalCustomerCount, 0, 0, $remarks, $status, $current_user
            ]);
            $revisionId = $pdo->lastInsertId();

            // Prepare statements for price_revision_items and updating rates
            $insRevItem = $pdo->prepare("
                INSERT INTO price_revision_items (revision_id, item_id, customer_id, tier_key, old_price, adjustment_value, new_price, status)
                VALUES (?, ?, ?, ?, ?, ?, ?, 'Applied')
            ");
            $updItemPrice = $pdo->prepare("UPDATE inv_items SET selling_price = ?, price_updated_at = NOW() WHERE id = ? AND company_id = ?");
            $upsertTierPrice = $pdo->prepare("
                INSERT INTO tier_item_prices (company_id, tier_key, item_id, price, updated_by)
                VALUES (?, ?, ?, ?, ?)
                ON DUPLICATE KEY UPDATE price = VALUES(price), updated_by = VALUES(updated_by)
            ");
            $updCustPrice = $pdo->prepare("UPDATE customer_item_prices SET custom_price = ?, updated_by = ? WHERE id = ?");
            $insCustPrice = $pdo->prepare("
                INSERT INTO customer_item_prices (company_id, customer_id, item_id, custom_price, notes, updated_by)
                VALUES (?, ?, ?, ?, ?, ?)
                ON DUPLICATE KEY UPDATE custom_price = VALUES(custom_price), updated_by = VALUES(updated_by)
            ");
            $autoNoteTag = "Auto-created by Revision " . $rev_no;

            foreach ($targetItems as $itm) {
                $itmId = intval($itm['id']);
                $bId = intval($itm['brand_id']);
                $baseGenPrice = floatval($itm['selling_price']);

                // If specific brand rules are provided, skip items of unselected brands
                if (!empty($enabledBrandIds) && !isset($brand_rules[$bId])) {
                    continue;
                }

                // Calculate Delta
                $useMethod = $method;
                $useValue = $value;
                if (isset($brand_rules[$bId])) {
                    $useMethod = $brand_rules[$bId]['method'];
                    $useValue = $brand_rules[$bId]['value'];
                }

                $processedItemsCount++;

                if (!$customer_id) {
                    $itemDeltaSum = 0.0;
                    $itemPctSum = 0.0;
                    foreach ($targetTiers as $tk) {
                        $oldTierPrice = ($tk === 'General') ? $baseGenPrice : ($tierRateMap[$tk][$itmId] ?? $baseGenPrice);
                        $newTierPrice = computeAdjustedPrice($oldTierPrice, $useMethod, $useValue, $adj_type);
                        $actualDelta = $newTierPrice - $oldTierPrice;
                        $itemDeltaSum += $actualDelta;
                        if ($oldTierPrice > 0) $itemPctSum += ($actualDelta / $oldTierPrice) * 100.0;

                        // Audit line per Base/Tier Price (customer_id = NULL, tier_key = $tk)
                        $insRevItem->execute([$revisionId, $itmId, null, $tk, $oldTierPrice, $actualDelta, $newTierPrice]);
                        if ($status === 'Active') {
                            if ($tk === 'General') {
                                $updItemPrice->execute([$newTierPrice, $itmId, $company_id]);
                            } else {
                                $upsertTierPrice->execute([$company_id, $tk, $itmId, $newTierPrice, $current_user]);
                            }
                        }
                    }
                    $tierCnt = max(1, count($targetTiers));
                    $totalIncRs += ($itemDeltaSum / $tierCnt);
                    $totalIncPct += ($itemPctSum / $tierCnt);

                    // Preserve difference for existing custom customer prices when General tier is included
                    if (in_array('General', $targetTiers, true) && isset($customByItem[$itmId])) {
                        foreach ($customByItem[$itmId] as $crRow) {
                            $cid = intval($crRow['customer_id']);
                            $oldCustRate = floatval($crRow['custom_price']);
                            $newCustRate = computeAdjustedPrice($oldCustRate, $useMethod, $useValue, $adj_type);

                            $insRevItem->execute([$revisionId, $itmId, $cid, 'Custom', $oldCustRate, ($newCustRate - $oldCustRate), $newCustRate]);
                            if ($status === 'Active') {
                                $updCustPrice->execute([$newCustRate, $current_user, $crRow['id']]);
                            }
                        }
                    }
                } else {
                    // Selected Customer: update existing custom price or create new custom row from base/tier rate
                    $existingCr = null;
                    if (isset($customByItem[$itmId])) {
                        foreach ($customByItem[$itmId] as $crRow) {
                            if (intval($crRow['customer_id']) === $customer_id) {
                                $existingCr = $crRow;
                                break;
                            }
                        }
                    }

                    $refTier = ($price_tier === 'All') ? 'General' : $price_tier;
                    $oldGenPrice = ($refTier === 'General') ? $baseGenPrice : ($tierRateMap[$refTier][$itmId] ?? $baseGenPrice);
                    $oldCustRate = $existingCr ? floatval($existingCr['custom_price']) : $oldGenPrice;
                    $newCustRate = computeAdjustedPrice($oldCustRate, $useMethod, $useValue, $adj_type);
                    $actualCustDelta = $newCustRate - $oldCustRate;

                    $totalIncRs += $actualCustDelta;
                    if ($oldCustRate > 0) $totalIncPct += ($actualCustDelta / $oldCustRate) * 100.0;

                    $insRevItem->execute([$revisionId, $itmId, $customer_id, 'Custom', $oldCustRate, $actualCustDelta, $newCustRate]);
                    if ($status === 'Active') {
                        if ($existingCr) {
                            $updCustPrice->execute([$newCustRate, $current_user, $existingCr['id']]);
                        } else {
                            $insCustPrice->execute([$company_id, $customer_id, $itmId, $newCustRate, $autoNoteTag, $current_user]);
                        }
                    }
                }
            }

            // Update averages & exact processed items count in revision master
            $avgIncRs = $processedItemsCount > 0 ? round($totalIncRs / $processedItemsCount, 2) : 0;
            $avgIncPct = $processedItemsCount > 0 ? round($totalIncPct / $processedItemsCount, 2) : 0;
            $updRevMaster = $pdo->prepare("UPDATE price_revisions SET total_items_affected = ?, avg_increase_rs = ?, avg_increase_pct = ? WHERE id = ?");
            $updRevMaster->execute([$processedItemsCount, $avgIncRs, $avgIncPct, $revisionId]);

            // Commit Transaction
            $pdo->commit();

            // Activity Log
            if (function_exists('logActivity')) {
                logActivity('Price Revision', 'Apply Revision', $rev_no, "Price Revision $rev_no applied ($price_tier / $adj_type: $avgIncRs Rs / $avgIncPct %)");
            }

            echo json_encode([
                'status' => 'success',
                'message' => "Price Revision $rev_no applied successfully! (" . ($status === 'Future' ? 'Scheduled for effective date: ' . $eff_date : 'Effective immediately') . ")",
                'revision_id' => $revisionId,
                'revision_no' => $rev_no,
                'items_affected' => $processedItemsCount,
                'status_type' => $status
            ]);
            break;
        }

        // ==========================================
        // 7. GET REVISION HISTORY
        // ==========================================
        case 'get_history': {
            $from_date = $_GET['from_date'] ?? null;
            $to_date = $_GET['to_date'] ?? null;
            $status_filter = $_GET['status'] ?? '';
            $search = trim($_GET['search'] ?? '');

            $sql = "
                SELECT pr.*, 
                       b.name as brand_name,
                       c.name as category_name,
                       i.name as item_name,
                       cl.name as customer_name
                FROM price_revisions pr
                LEFT JOIN inv_brands b ON pr.brand_id = b.id
                LEFT JOIN inv_main_categories c ON pr.category_id = c.id
                LEFT JOIN inv_items i ON pr.item_id = i.id
                LEFT JOIN coa_list cl ON pr.customer_id = cl.id
                WHERE pr.company_id = ?
            ";
            $params = [$company_id];

            if ($from_date) {
                $sql .= " AND pr.revision_date >= ?";
                $params[] = $from_date;
            }
            if ($to_date) {
                $sql .= " AND pr.revision_date <= ?";
                $params[] = $to_date;
            }
            if ($status_filter) {
                $sql .= " AND pr.status = ?";
                $params[] = $status_filter;
            }
            if ($search !== '') {
                $sql .= " AND (pr.revision_no LIKE ? OR pr.remarks LIKE ? OR b.name LIKE ?)";
                $params[] = "%$search%";
                $params[] = "%$search%";
                $params[] = "%$search%";
            }

            $sql .= " ORDER BY pr.id DESC";
            $stmt = $pdo->prepare($sql);
            $stmt->execute($params);
            $history = $stmt->fetchAll();

            echo json_encode([
                'status' => 'success',
                'history' => $history,
                'count' => count($history)
            ]);
            break;
        }

        // ==========================================
        // 8. GET REVISION DETAILS (FOR VIEW / PRINT / PDF / EXCEL)
        // ==========================================
        case 'get_revision_details': {
            $rev_id = intval($_GET['revision_id'] ?? 0);
            if (!$rev_id) {
                echo json_encode(['status' => 'error', 'message' => 'Revision ID required']);
                break;
            }

            // Header
            $hStmt = $pdo->prepare("
                SELECT pr.*, b.name as brand_name, c.name as category_name 
                FROM price_revisions pr
                LEFT JOIN inv_brands b ON pr.brand_id = b.id
                LEFT JOIN inv_main_categories c ON pr.category_id = c.id
                WHERE pr.id = ? AND pr.company_id = ?
            ");
            $hStmt->execute([$rev_id, $company_id]);
            $header = $hStmt->fetch();

            if (!$header) {
                echo json_encode(['status' => 'error', 'message' => 'Revision record not found']);
                break;
            }

            // Line items
            $iStmt = $pdo->prepare("
                SELECT pri.*, i.code as item_code, i.name as item_name, b.name as brand_name,
                       cl.code as customer_code, cl.name as customer_name
                FROM price_revision_items pri
                INNER JOIN inv_items i ON pri.item_id = i.id
                LEFT JOIN inv_brands b ON i.brand_id = b.id
                LEFT JOIN coa_list cl ON pri.customer_id = cl.id
                WHERE pri.revision_id = ?
                ORDER BY i.name ASC, pri.customer_id ASC
            ");
            $iStmt->execute([$rev_id]);
            $items = $iStmt->fetchAll();

            echo json_encode([
                'status' => 'success',
                'header' => $header,
                'items' => $items
            ]);
            break;
        }

        // ==========================================
        // 9. ROLLBACK / RESTORE PRICE REVISION
        // ==========================================
        case 'rollback_revision': {
            $input = json_decode(file_get_contents('php://input'), true) ?? $_POST;
            $auth = verifyAdminAuthorization($pdo, $company_id, $input['admin_password'] ?? '');
            if (!$auth['ok']) {
                echo json_encode(['status' => 'error', 'auth_failed' => true, 'message' => $auth['message']]);
                break;
            }
            $rev_id = intval($input['revision_id'] ?? 0);

            if (!$rev_id) {
                echo json_encode(['status' => 'error', 'message' => 'Revision ID is required for rollback']);
                break;
            }

            // Fetch revision
            $revStmt = $pdo->prepare("SELECT * FROM price_revisions WHERE id = ? AND company_id = ?");
            $revStmt->execute([$rev_id, $company_id]);
            $rev = $revStmt->fetch();

            if (!$rev) {
                echo json_encode(['status' => 'error', 'message' => 'Price revision not found']);
                break;
            }

            if ($rev['status'] === 'Reversed') {
                echo json_encode(['status' => 'error', 'message' => 'This revision has already been reversed/restored']);
                break;
            }

            $pdo->beginTransaction();

            $restoredCount = 0;
            if ($rev['status'] !== 'Future') {
                // Fetch revision items that were applied
                $itemsStmt = $pdo->prepare("SELECT * FROM price_revision_items WHERE revision_id = ? AND status = 'Applied'");
                $itemsStmt->execute([$rev_id]);
                $revItems = $itemsStmt->fetchAll();

                $updItem = $pdo->prepare("UPDATE inv_items SET selling_price = ?, price_updated_at = NOW() WHERE id = ? AND company_id = ?");
                $updTier = $pdo->prepare("UPDATE tier_item_prices SET price = ?, updated_by = ? WHERE company_id = ? AND tier_key = ? AND item_id = ?");
                $revTier = normalizePriceTier($rev['price_tier'] ?? 'General');
                $chkCustNote = $pdo->prepare("SELECT id, notes FROM customer_item_prices WHERE company_id = ? AND customer_id = ? AND item_id = ?");
                $delCust = $pdo->prepare("DELETE FROM customer_item_prices WHERE id = ?");
                $updCust = $pdo->prepare("UPDATE customer_item_prices SET custom_price = ?, updated_by = ? WHERE company_id = ? AND customer_id = ? AND item_id = ?");
                $autoNoteTag = "Auto-created by Revision " . $rev['revision_no'];

                foreach ($revItems as $ri) {
                    $oldPrice = floatval($ri['old_price']);
                    $itmId = intval($ri['item_id']);
                    $custId = !empty($ri['customer_id']) ? intval($ri['customer_id']) : null;
                    $rowTier = !empty($ri['tier_key']) ? normalizePriceTier($ri['tier_key']) : ($revTier === 'All' ? 'General' : $revTier);

                    if ($custId === null) {
                        if ($rowTier === 'General') {
                            $updItem->execute([$oldPrice, $itmId, $company_id]);
                        } else {
                            $updTier->execute([$oldPrice, $current_user, $company_id, $rowTier, $itmId]);
                        }
                    } else {
                        $chkCustNote->execute([$company_id, $custId, $itmId]);
                        $cRow = $chkCustNote->fetch(PDO::FETCH_ASSOC);
                        if ($cRow && trim((string)($cRow['notes'] ?? '')) === $autoNoteTag) {
                            $delCust->execute([intval($cRow['id'])]);
                        } else {
                            $updCust->execute([$oldPrice, $current_user, $company_id, $custId, $itmId]);
                        }
                    }
                    $restoredCount++;
                }
            }

            // Mark revision items as Reversed
            $pdo->prepare("UPDATE price_revision_items SET status = 'Reversed' WHERE revision_id = ?")->execute([$rev_id]);

            // Mark revision master as Reversed with timestamp and user
            $pdo->prepare("UPDATE price_revisions SET status = 'Reversed', reversed_at = NOW(), reversed_by = ? WHERE id = ?")
                ->execute([$current_user, $rev_id]);

            $pdo->commit();

            // Log activity
            if (function_exists('logActivity')) {
                logActivity('Price Revision', 'Rollback Revision', $rev['revision_no'], "Price Revision {$rev['revision_no']} rolled back. $restoredCount prices restored.");
            }

            echo json_encode([
                'status' => 'success',
                'message' => "Revision {$rev['revision_no']} successfully reversed! All $restoredCount previous prices have been restored.",
                'revision_no' => $rev['revision_no'],
                'restored_count' => $restoredCount
            ]);
            break;
        }

        // ==========================================
        // 10. GET EFFECTIVE CUSTOMER / ITEM PRICE (For Sales Invoice & POS)
        // ==========================================
        case 'get_effective_price': {
            $item_id = intval($_GET['item_id'] ?? 0);
            $customer_id = intval($_GET['customer_id'] ?? 0);
            $date = $_GET['date'] ?? date('Y-m-d');

            if (!$item_id) {
                echo json_encode(['status' => 'error', 'message' => 'item_id required']);
                break;
            }

            // Priority 1: Customer-specific custom price
            $customPrice = null;
            $customerTier = 'General';
            $tierPrice = null;
            if ($customer_id) {
                $cpStmt = $pdo->prepare("SELECT custom_price FROM customer_item_prices WHERE company_id = ? AND customer_id = ? AND item_id = ?");
                $cpStmt->execute([$company_id, $customer_id, $item_id]);
                $val = $cpStmt->fetchColumn();
                if ($val !== false && $val !== null) {
                    $customPrice = floatval($val);
                }

                // Priority 2: Customer's Price Tier (Wholesaler / Dealer)
                $ctStmt = $pdo->prepare("SELECT COALESCE(NULLIF(price_tier, ''), 'General') FROM customers WHERE coa_list_id = ? AND company_id = ? LIMIT 1");
                $ctStmt->execute([$customer_id, $company_id]);
                $customerTier = normalizePriceTier($ctStmt->fetchColumn() ?: 'General');
                if ($customerTier !== 'General') {
                    $tpStmt = $pdo->prepare("SELECT price FROM tier_item_prices WHERE company_id = ? AND tier_key = ? AND item_id = ?");
                    $tpStmt->execute([$company_id, $customerTier, $item_id]);
                    $tVal = $tpStmt->fetchColumn();
                    if ($tVal !== false && $tVal !== null) {
                        $tierPrice = floatval($tVal);
                    }
                }
            }

            // Priority 3: General item price
            $gStmt = $pdo->prepare("SELECT selling_price FROM inv_items WHERE id = ? AND company_id = ?");
            $gStmt->execute([$item_id, $company_id]);
            $generalPrice = floatval($gStmt->fetchColumn() ?: 0);

            $effectivePrice = ($customPrice !== null) ? $customPrice : (($tierPrice !== null) ? $tierPrice : $generalPrice);

            echo json_encode([
                'status' => 'success',
                'item_id' => $item_id,
                'customer_id' => $customer_id,
                'price_tier' => $customerTier,
                'is_customized' => ($customPrice !== null),
                'custom_price' => $customPrice,
                'tier_price' => $tierPrice,
                'general_price' => $generalPrice,
                'effective_price' => $effectivePrice
            ]);
            break;
        }

        // ==========================================
        // 11. BRAND-WISE PRICING STATS
        // ==========================================
        case 'get_brand_pricing_stats': {
            $stmt = $pdo->prepare("
                SELECT b.id, b.name as brand_name, 
                       COUNT(i.id) as total_items,
                       AVG(i.selling_price) as avg_price,
                       MIN(i.selling_price) as min_price,
                       MAX(i.selling_price) as max_price
                FROM inv_brands b
                LEFT JOIN inv_items i ON i.brand_id = b.id AND i.company_id = ? AND (i.is_inactive = 0 OR i.is_inactive IS NULL)
                WHERE b.company_id = ?
                GROUP BY b.id, b.name
                ORDER BY b.name ASC
            ");
            $stmt->execute([$company_id, $company_id]);
            $brands = $stmt->fetchAll();

            echo json_encode([
                'status' => 'success',
                'brands' => $brands
            ]);
            break;
        }

        case 'save_price_image': {
            $data = json_decode(file_get_contents('php://input'), true) ?? $_POST;
            $imageData = $data['image_base64'] ?? '';
            $rawName = $data['file_name'] ?? 'price_list';
            $sanitized = preg_replace('/[^a-zA-Z0-9_-]/', '_', $rawName);
            $fileName = $sanitized . '_' . time() . '.jpg';

            if (empty($imageData)) {
                echo json_encode(['status' => 'error', 'message' => 'No image data provided']);
                break;
            }

            if (strpos($imageData, ',') !== false) {
                $imageData = explode(',', $imageData)[1];
            }
            $decoded = base64_decode($imageData);
            if ($decoded === false) {
                echo json_encode(['status' => 'error', 'message' => 'Invalid base64 image data']);
                break;
            }

            $uploadDir = __DIR__ . '/../uploads/price_lists';
            if (!is_dir($uploadDir)) {
                @mkdir($uploadDir, 0777, true);
            }

            $filePath = $uploadDir . '/' . $fileName;
            file_put_contents($filePath, $decoded);

            // Compute public URL
            $protocol = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') ? "https://" : "http://";
            $host = $_SERVER['HTTP_HOST'] ?? 'localhost';
            $scriptDir = str_replace('\\', '/', dirname($_SERVER['SCRIPT_NAME']));
            $parentDir = str_replace('\\', '/', dirname($scriptDir));
            $parentDir = ($parentDir === '/' || $parentDir === '\\' || $parentDir === '.') ? '' : $parentDir;
            $fileUrl = $protocol . $host . $parentDir . '/uploads/price_lists/' . $fileName;

            echo json_encode([
                'status' => 'success',
                'file_url' => $fileUrl,
                'file_name' => $fileName,
                'relative_path' => 'uploads/price_lists/' . $fileName
            ]);
            break;
        }

        case 'save_print_asset': {
            $data = json_decode(file_get_contents('php://input'), true) ?? $_POST;
            $assetKey = trim($data['asset_key'] ?? '');
            $imageData = trim($data['image_data'] ?? '');
            $allowedKeys = ['pipes_fittings', 'fittings', 'pipes', 'custom_header'];

            if (!in_array($assetKey, $allowedKeys, true)) {
                echo json_encode(['status' => 'error', 'message' => 'Invalid asset key']);
                break;
            }
            if (strpos($imageData, 'data:image/') !== 0) {
                echo json_encode(['status' => 'error', 'message' => 'Valid image file is required']);
                break;
            }

            $upStmt = $pdo->prepare("
                INSERT INTO price_list_print_assets (company_id, asset_key, image_data, updated_by)
                VALUES (?, ?, ?, ?)
                ON DUPLICATE KEY UPDATE image_data = VALUES(image_data), updated_by = VALUES(updated_by)
            ");
            $upStmt->execute([$company_id, $assetKey, $imageData, $current_user]);
            echo json_encode([
                'status' => 'success',
                'asset_key' => $assetKey,
                'message' => 'Image permanently saved! Jab tak aap nayi image upload nahi karenge yehi print hogi.'
            ]);
            break;
        }

        case 'reset_print_asset': {
            $data = json_decode(file_get_contents('php://input'), true) ?? $_POST;
            $assetKey = trim($data['asset_key'] ?? '');
            $allowedKeys = ['pipes_fittings', 'fittings', 'pipes', 'custom_header'];
            if (!in_array($assetKey, $allowedKeys, true)) {
                echo json_encode(['status' => 'error', 'message' => 'Invalid asset key']);
                break;
            }
            $delStmt = $pdo->prepare("DELETE FROM price_list_print_assets WHERE company_id = ? AND asset_key = ?");
            $delStmt->execute([$company_id, $assetKey]);
            echo json_encode(['status' => 'success', 'asset_key' => $assetKey, 'message' => 'Default image restored.']);
            break;
        }

        case 'save_share_snapshot': {
            $data = json_decode(file_get_contents('php://input'), true) ?? $_POST;
            $title = trim($data['title'] ?? 'Price List');
            if ($title === '') $title = 'Price List';
            $catalogDate = trim($data['catalog_date'] ?? '');
            $htmlSnapshot = $data['html_snapshot'] ?? '';
            if (trim($htmlSnapshot) === '') {
                echo json_encode(['status' => 'error', 'message' => 'Empty price list snapshot']);
                break;
            }
            $token = bin2hex(random_bytes(8));
            $ins = $pdo->prepare("
                INSERT INTO price_list_shares (company_id, share_token, title, catalog_date, html_snapshot, created_by)
                VALUES (?, ?, ?, ?, ?, ?)
            ");
            $ins->execute([$company_id, $token, mb_substr($title, 0, 250), mb_substr($catalogDate, 0, 60), $htmlSnapshot, $current_user]);
            echo json_encode([
                'status' => 'success',
                'token' => $token,
                'share_url' => "view.php?type=price_list&token={$token}&co={$company_id}"
            ]);
            break;
        }

        default:
            echo json_encode(['status' => 'error', 'message' => "Invalid action: '$action'"]);
            break;
    }

} catch (Exception $e) {
    if (isset($pdo) && $pdo->inTransaction()) {
        $pdo->rollBack();
    }
    echo json_encode([
        'status' => 'error',
        'message' => 'Server Error: ' . $e->getMessage()
    ]);
}

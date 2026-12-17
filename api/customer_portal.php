<?php
header('Content-Type: application/json');
require_once __DIR__ . '/db_config.php';

try {
    // 1. Ensure isolated Customer Portal tables exist (never alters existing ERP tables)
    $pdo->exec("
        CREATE TABLE IF NOT EXISTS customer_portal_users (
            id INT AUTO_INCREMENT PRIMARY KEY,
            company_id INT NOT NULL DEFAULT 1,
            customer_id INT NOT NULL UNIQUE,
            username VARCHAR(80) NOT NULL UNIQUE,
            password_hash VARCHAR(255) NOT NULL,
            is_active TINYINT(1) NOT NULL DEFAULT 1,
            last_login DATETIME NULL,
            created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
            updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
            INDEX (company_id, is_active)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    ");

    $pdo->exec("
        CREATE TABLE IF NOT EXISTS customer_portal_orders (
            id INT AUTO_INCREMENT PRIMARY KEY,
            company_id INT NOT NULL DEFAULT 1,
            order_no VARCHAR(40) NOT NULL,
            customer_id INT NOT NULL,
            order_date DATE NOT NULL,
            total_qty DECIMAL(20,2) NOT NULL DEFAULT 0,
            total_weight DECIMAL(20,2) NOT NULL DEFAULT 0,
            total_amount DECIMAL(20,2) NOT NULL DEFAULT 0,
            remarks TEXT NULL,
            status ENUM('Pending','In Progress','Delivered','Rejected') NOT NULL DEFAULT 'Pending',
            sale_order_id INT NULL,
            sale_invoice_id INT NULL,
            approved_at DATETIME NULL,
            delivered_at DATETIME NULL,
            rejected_reason VARCHAR(255) NULL,
            created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
            INDEX (company_id, status),
            INDEX (customer_id, order_date)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    ");

    $pdo->exec("
        CREATE TABLE IF NOT EXISTS customer_portal_order_items (
            id INT AUTO_INCREMENT PRIMARY KEY,
            portal_order_id INT NOT NULL,
            item_id INT NOT NULL,
            item_code VARCHAR(50) NULL,
            item_name VARCHAR(255) NOT NULL,
            unit VARCHAR(30) NULL,
            qty DECIMAL(20,2) NOT NULL DEFAULT 0,
            qty_per_piece DECIMAL(20,4) NOT NULL DEFAULT 0,
            weight_kg DECIMAL(20,2) NOT NULL DEFAULT 0,
            rate DECIMAL(20,2) NOT NULL DEFAULT 0,
            amount DECIMAL(20,2) NOT NULL DEFAULT 0,
            INDEX (portal_order_id)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    ");

    $action = $_GET['action'] ?? '';
    $input = [];
    if ($_SERVER['REQUEST_METHOD'] === 'POST') {
        $input = json_decode(file_get_contents('php://input'), true) ?: $_POST;
    }

    // =========================================================================
    // A. ADMIN ENDPOINTS (Customer Portal Profiles)
    // =========================================================================
    if ($action === 'get_customers') {
        $company_id = intval($_GET['company_id'] ?? ($_SESSION['company_id'] ?? 1));
        $stmt = $pdo->prepare("
            SELECT c.id as customer_id,
                   c.coa_list_id,
                   cl.code as customer_code,
                   cl.name as customer_name,
                   COALESCE(NULLIF(TRIM(c.mobile),''), c.telephone, '') as mobile,
                   c.address,
                   cpu.id as portal_user_id,
                   cpu.username as portal_username,
                   cpu.is_active as portal_active,
                   DATE_FORMAT(cpu.last_login, '%d-%b-%Y %h:%i %p') as last_login_fmt
            FROM customers c
            INNER JOIN coa_list cl ON c.coa_list_id = cl.id
            LEFT JOIN customer_portal_users cpu ON cpu.customer_id = c.id
            WHERE c.company_id = ?
            ORDER BY cl.name ASC
        ");
        $stmt->execute([$company_id]);
        echo json_encode(['status' => 'success', 'data' => $stmt->fetchAll(PDO::FETCH_ASSOC)]);
        exit;
    }

    if ($action === 'save_profile' && $_SERVER['REQUEST_METHOD'] === 'POST') {
        $company_id = intval($input['company_id'] ?? ($_SESSION['company_id'] ?? 1));
        $customer_id = intval($input['customer_id'] ?? 0);
        $username = trim((string)($input['username'] ?? ''));
        $password = (string)($input['password'] ?? '');
        $is_active = isset($input['is_active']) ? (intval($input['is_active']) ? 1 : 0) : 1;

        if ($customer_id <= 0 || $username === '') {
            echo json_encode(['status' => 'error', 'error' => 'Customer and Username are required.']);
            exit;
        }

        // Check duplicate username for another customer
        $dupStmt = $pdo->prepare("SELECT id, customer_id FROM customer_portal_users WHERE LOWER(username) = LOWER(?) LIMIT 1");
        $dupStmt->execute([$username]);
        $dupRow = $dupStmt->fetch(PDO::FETCH_ASSOC);
        if ($dupRow && intval($dupRow['customer_id']) !== $customer_id) {
            echo json_encode(['status' => 'error', 'error' => 'This username is already assigned to another customer.']);
            exit;
        }

        // Check if profile exists for this customer
        $exStmt = $pdo->prepare("SELECT id FROM customer_portal_users WHERE customer_id = ? LIMIT 1");
        $exStmt->execute([$customer_id]);
        $exRow = $exStmt->fetch(PDO::FETCH_ASSOC);

        if ($exRow) {
            if ($password !== '') {
                $hash = password_hash($password, PASSWORD_DEFAULT);
                $up = $pdo->prepare("UPDATE customer_portal_users SET username = ?, password_hash = ?, is_active = ? WHERE customer_id = ?");
                $up->execute([$username, $hash, $is_active, $customer_id]);
            } else {
                $up = $pdo->prepare("UPDATE customer_portal_users SET username = ?, is_active = ? WHERE customer_id = ?");
                $up->execute([$username, $is_active, $customer_id]);
            }
        } else {
            if ($password === '') {
                echo json_encode(['status' => 'error', 'error' => 'Password is required when creating a new customer profile.']);
                exit;
            }
            $hash = password_hash($password, PASSWORD_DEFAULT);
            $ins = $pdo->prepare("INSERT INTO customer_portal_users (company_id, customer_id, username, password_hash, is_active) VALUES (?, ?, ?, ?, ?)");
            $ins->execute([$company_id, $customer_id, $username, $hash, $is_active]);
        }

        echo json_encode(['status' => 'success']);
        exit;
    }

    if ($action === 'toggle_profile' && $_SERVER['REQUEST_METHOD'] === 'POST') {
        $customer_id = intval($input['customer_id'] ?? 0);
        $is_active = intval($input['is_active'] ?? 0) ? 1 : 0;
        $pdo->prepare("UPDATE customer_portal_users SET is_active = ? WHERE customer_id = ?")->execute([$is_active, $customer_id]);
        echo json_encode(['status' => 'success']);
        exit;
    }

    if ($action === 'delete_profile' && $_SERVER['REQUEST_METHOD'] === 'POST') {
        $customer_id = intval($input['customer_id'] ?? 0);
        $pdo->prepare("DELETE FROM customer_portal_users WHERE customer_id = ?")->execute([$customer_id]);
        echo json_encode(['status' => 'success']);
        exit;
    }

    // =========================================================================
    // A2. SALES / ERP PORTAL ORDERS ENDPOINTS
    // =========================================================================
    $syncDeliveredFromSaleOrders = function($compId) use ($pdo) {
        try {
            $pdo->prepare("
                UPDATE customer_portal_orders o
                INNER JOIN sale_orders so ON o.sale_order_id = so.id
                SET o.status = 'Delivered',
                    o.delivered_at = COALESCE(o.delivered_at, NOW())
                WHERE o.company_id = ?
                  AND o.status = 'In Progress'
                  AND (COALESCE(so.converted_to_invtax, 0) = 1 OR COALESCE(so.converted_to_invnontax, 0) = 1)
            ")->execute([$compId]);
        } catch (Exception $e) {}
    };

    if ($action === 'get_portal_orders') {
        $company_id = intval($_GET['company_id'] ?? ($_SESSION['company_id'] ?? 1));
        $syncDeliveredFromSaleOrders($company_id);

        $stmt = $pdo->prepare("
            SELECT o.*,
                   cl.code as customer_code,
                   cl.name as customer_name,
                   COALESCE(NULLIF(TRIM(c.mobile),''), c.telephone, '') as mobile,
                   so.serial_no as sale_order_serial,
                   CASE
                       WHEN o.status = 'Delivered' AND o.delivered_at IS NOT NULL AND o.delivered_at <= DATE_SUB(NOW(), INTERVAL 24 HOUR)
                       THEN 'Completed'
                       ELSE o.status
                   END as display_status
            FROM customer_portal_orders o
            INNER JOIN customers c ON o.customer_id = c.id
            INNER JOIN coa_list cl ON c.coa_list_id = cl.id
            LEFT JOIN sale_orders so ON o.sale_order_id = so.id
            WHERE o.company_id = ?
            ORDER BY o.id DESC
        ");
        $stmt->execute([$company_id]);
        $orders = $stmt->fetchAll(PDO::FETCH_ASSOC);

        $itemStmt = $pdo->prepare("SELECT * FROM customer_portal_order_items WHERE portal_order_id = ? ORDER BY id ASC");
        foreach ($orders as &$ord) {
            $itemStmt->execute([intval($ord['id'])]);
            $ord['items'] = $itemStmt->fetchAll(PDO::FETCH_ASSOC);
        }
        echo json_encode(['status' => 'success', 'data' => $orders]);
        exit;
    }

    if ($action === 'approve_order' && $_SERVER['REQUEST_METHOD'] === 'POST') {
        $portalOrderId = intval($input['portal_order_id'] ?? 0);
        $company_id = intval($input['company_id'] ?? ($_SESSION['company_id'] ?? 1));
        if ($portalOrderId <= 0) {
            echo json_encode(['status' => 'error', 'error' => 'Invalid order ID.']);
            exit;
        }

        $ordStmt = $pdo->prepare("
            SELECT o.*, c.coa_list_id, c.address, COALESCE(NULLIF(TRIM(c.mobile),''), c.telephone, '') as phone, c.ntn_cnic, c.st_reg_no
            FROM customer_portal_orders o
            INNER JOIN customers c ON o.customer_id = c.id
            WHERE o.id = ? AND o.company_id = ?
            LIMIT 1
        ");
        $ordStmt->execute([$portalOrderId, $company_id]);
        $ord = $ordStmt->fetch(PDO::FETCH_ASSOC);
        if (!$ord) {
            echo json_encode(['status' => 'error', 'error' => 'Order not found.']);
            exit;
        }
        if ($ord['status'] !== 'Pending') {
            echo json_encode(['status' => 'error', 'error' => 'Only Pending orders can be approved.']);
            exit;
        }

        $itStmt = $pdo->prepare("SELECT * FROM customer_portal_order_items WHERE portal_order_id = ? ORDER BY id ASC");
        $itStmt->execute([$portalOrderId]);
        $lines = $itStmt->fetchAll(PDO::FETCH_ASSOC);

        $pdo->beginTransaction();
        try {
            $maxStmt = $pdo->prepare("SELECT COALESCE(MAX(CAST(serial_no AS UNSIGNED)), 0) FROM sale_orders WHERE company_id = ?");
            $maxStmt->execute([$company_id]);
            $nextSerial = intval($maxStmt->fetchColumn()) + 1;

            $totPieces = floatval($ord['total_qty']);
            $totQty = floatval($ord['total_weight']) > 0 ? floatval($ord['total_weight']) : $totPieces;
            $totAmt = floatval($ord['total_amount']);

            $soSql = "INSERT INTO sale_orders (
                company_id, serial_no, date, customer_coa_id, customer_order_ref,
                customer_address, customer_telephone, customer_ntn, customer_gst,
                delivery_date, terms_of_payment, job_id, employee_id,
                total_pieces, total_qty, total_excl_tax, total_tax_amount,
                total_further_tax, total_amount, remarks, is_cancelled,
                converted_to_dc, converted_to_invtax, converted_to_invnontax
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '', NULL, NULL, ?, ?, ?, 0, 0, ?, ?, 0, 0, 0, 0)";
            $pdo->prepare($soSql)->execute([
                $company_id, $nextSerial, $ord['order_date'], intval($ord['coa_list_id']), $ord['order_no'],
                $ord['address'] ?? '', $ord['phone'] ?? '', $ord['ntn_cnic'] ?? '', $ord['st_reg_no'] ?? '',
                $ord['order_date'], $totPieces, $totQty, $totAmt, $totAmt,
                trim('Portal Order ' . $ord['order_no'] . ($ord['remarks'] ? ' - ' . $ord['remarks'] : ''))
            ]);
            $saleOrderId = intval($pdo->lastInsertId());

            $soiSql = "INSERT INTO sale_order_items (
                sale_order_id, item_id, item_type, pieces, qty, rate, val_excl_tax,
                tax_rate, tax_amount, further_tax_rate, further_tax_amount, val_incl_tax
            ) VALUES (?, ?, 'inventory', ?, ?, ?, ?, 0, 0, 0, 0, ?)";
            $soiStmt = $pdo->prepare($soiSql);
            foreach ($lines as $ln) {
                $lnQty = floatval($ln['weight_kg']) > 0 ? floatval($ln['weight_kg']) : floatval($ln['qty']);
                $soiStmt->execute([
                    $saleOrderId, intval($ln['item_id']), floatval($ln['qty']), $lnQty,
                    floatval($ln['rate']), floatval($ln['amount']), floatval($ln['amount'])
                ]);
            }

            $pdo->prepare("UPDATE customer_portal_orders SET status = 'In Progress', sale_order_id = ?, approved_at = NOW() WHERE id = ?")
                ->execute([$saleOrderId, $portalOrderId]);

            $pdo->commit();
            echo json_encode(['status' => 'success', 'sale_order_id' => $saleOrderId, 'sale_order_serial' => $nextSerial]);
            exit;
        } catch (Exception $eTx) {
            $pdo->rollBack();
            throw $eTx;
        }
    }

    if ($action === 'reject_order' && $_SERVER['REQUEST_METHOD'] === 'POST') {
        $portalOrderId = intval($input['portal_order_id'] ?? 0);
        $reason = trim((string)($input['reason'] ?? 'Rejected by Sales'));
        $pdo->prepare("UPDATE customer_portal_orders SET status = 'Rejected', rejected_reason = ? WHERE id = ? AND status = 'Pending'")
            ->execute([$reason, $portalOrderId]);
        echo json_encode(['status' => 'success']);
        exit;
    }

    if ($action === 'mark_delivered' && $_SERVER['REQUEST_METHOD'] === 'POST') {
        $portalOrderId = intval($input['portal_order_id'] ?? 0);
        $pdo->prepare("UPDATE customer_portal_orders SET status = 'Delivered', delivered_at = COALESCE(delivered_at, NOW()) WHERE id = ?")
            ->execute([$portalOrderId]);
        echo json_encode(['status' => 'success']);
        exit;
    }

    // =========================================================================
    // B. CUSTOMER PORTAL ENDPOINTS (Strictly isolated to $_SESSION['cp_customer_id'])
    // =========================================================================
    if ($action === 'portal_login' && $_SERVER['REQUEST_METHOD'] === 'POST') {
        $username = trim((string)($input['username'] ?? ''));
        $password = (string)($input['password'] ?? '');
        if ($username === '' || $password === '') {
            echo json_encode(['status' => 'error', 'error' => 'Please enter User ID and Password.']);
            exit;
        }

        $stmt = $pdo->prepare("
            SELECT cpu.*, c.coa_list_id, cl.name as customer_name, cl.code as customer_code,
                   comp.name as company_name, comp.logo_data as company_logo
            FROM customer_portal_users cpu
            INNER JOIN customers c ON cpu.customer_id = c.id
            INNER JOIN coa_list cl ON c.coa_list_id = cl.id
            LEFT JOIN companies comp ON cpu.company_id = comp.id
            WHERE LOWER(cpu.username) = LOWER(?)
            LIMIT 1
        ");
        $stmt->execute([$username]);
        $row = $stmt->fetch(PDO::FETCH_ASSOC);

        if (!$row || !password_verify($password, $row['password_hash'])) {
            echo json_encode(['status' => 'error', 'error' => 'Invalid User ID or Password.']);
            exit;
        }
        if (intval($row['is_active']) !== 1) {
            echo json_encode(['status' => 'error', 'error' => 'Your portal account is currently disabled. Please contact administrator.']);
            exit;
        }

        $_SESSION['cp_user_id'] = intval($row['id']);
        $_SESSION['cp_customer_id'] = intval($row['customer_id']);
        $_SESSION['cp_coa_id'] = intval($row['coa_list_id']);
        $_SESSION['cp_company_id'] = intval($row['company_id']);
        $_SESSION['cp_customer_name'] = $row['customer_name'];
        $_SESSION['cp_customer_code'] = $row['customer_code'];
        $_SESSION['cp_company_name'] = $row['company_name'] ?: 'Company Portal';

        $pdo->prepare("UPDATE customer_portal_users SET last_login = NOW() WHERE id = ?")->execute([intval($row['id'])]);

        echo json_encode([
            'status' => 'success',
            'customer' => [
                'customer_id' => intval($row['customer_id']),
                'customer_name' => $row['customer_name'],
                'customer_code' => $row['customer_code'],
                'company_name' => $_SESSION['cp_company_name'],
                'company_logo' => $row['company_logo'] ?? ''
            ]
        ]);
        exit;
    }

    if ($action === 'portal_logout') {
        unset($_SESSION['cp_user_id'], $_SESSION['cp_customer_id'], $_SESSION['cp_coa_id'], $_SESSION['cp_company_id'], $_SESSION['cp_customer_name'], $_SESSION['cp_customer_code'], $_SESSION['cp_company_name']);
        echo json_encode(['status' => 'success']);
        exit;
    }

    if ($action === 'portal_check') {
        if (!empty($_SESSION['cp_customer_id'])) {
            echo json_encode([
                'status' => 'logged_in',
                'customer' => [
                    'customer_id' => intval($_SESSION['cp_customer_id']),
                    'customer_name' => $_SESSION['cp_customer_name'] ?? '',
                    'customer_code' => $_SESSION['cp_customer_code'] ?? '',
                    'company_name' => $_SESSION['cp_company_name'] ?? 'Company Portal'
                ]
            ]);
        } else {
            echo json_encode(['status' => 'logged_out']);
        }
        exit;
    }

    // All remaining portal_* actions require active customer portal login
    if (strpos($action, 'portal_') === 0) {
        if (empty($_SESSION['cp_customer_id'])) {
            http_response_code(401);
            echo json_encode(['status' => 'error', 'error' => 'Please log in to continue.']);
            exit;
        }
        $cpCustId = intval($_SESSION['cp_customer_id']);
        $cpCoaId = intval($_SESSION['cp_coa_id']);
        $cpCompId = intval($_SESSION['cp_company_id']);

        if ($action === 'portal_items') {
            $stmt = $pdo->prepare("
                SELECT i.id, i.code, i.name, i.unit,
                       COALESCE(i.qty_per_piece, 0) as qty_per_piece,
                       COALESCE(NULLIF(cip.custom_price, 0), i.selling_price, 0) as rate
                FROM inv_items i
                LEFT JOIN customer_item_prices cip
                    ON cip.item_id = i.id AND cip.customer_id = ? AND cip.company_id = ?
                WHERE i.company_id = ?
                ORDER BY i.name ASC
            ");
            $stmt->execute([$cpCustId, $cpCompId, $cpCompId]);
            echo json_encode(['status' => 'success', 'data' => $stmt->fetchAll(PDO::FETCH_ASSOC)]);
            exit;
        }

        if ($action === 'portal_place_order' && $_SERVER['REQUEST_METHOD'] === 'POST') {
            $items = $input['items'] ?? [];
            $remarks = trim((string)($input['remarks'] ?? ''));
            if (!is_array($items) || count($items) === 0) {
                echo json_encode(['status' => 'error', 'error' => 'Please add at least one item to place an order.']);
                exit;
            }

            $pdo->beginTransaction();
            try {
                // Fetch authoritative rates from DB (never trust client-sent rate)
                $itemLookup = $pdo->prepare("
                    SELECT i.id, i.code, i.name, i.unit,
                           COALESCE(i.qty_per_piece, 0) as qty_per_piece,
                           COALESCE(NULLIF(cip.custom_price, 0), i.selling_price, 0) as rate
                    FROM inv_items i
                    LEFT JOIN customer_item_prices cip
                        ON cip.item_id = i.id AND cip.customer_id = ? AND cip.company_id = ?
                    WHERE i.id = ? AND i.company_id = ?
                    LIMIT 1
                ");

                $cleanLines = [];
                $totQty = 0; $totWeight = 0; $totAmount = 0;
                foreach ($items as $it) {
                    $itemId = intval($it['item_id'] ?? 0);
                    $qty = floatval($it['qty'] ?? 0);
                    if ($itemId <= 0 || $qty <= 0) continue;

                    $itemLookup->execute([$cpCustId, $cpCompId, $itemId, $cpCompId]);
                    $dbItem = $itemLookup->fetch(PDO::FETCH_ASSOC);
                    if (!$dbItem) continue;

                    $qpp = floatval($dbItem['qty_per_piece']);
                    $rate = floatval($dbItem['rate']);
                    $wt = ($qpp > 0) ? round($qty * $qpp, 2) : 0;
                    $amt = round($qty * $rate, 2);

                    $totQty += $qty;
                    $totWeight += $wt;
                    $totAmount += $amt;

                    $cleanLines[] = [
                        'item_id' => $itemId,
                        'item_code' => $dbItem['code'],
                        'item_name' => $dbItem['name'],
                        'unit' => $dbItem['unit'],
                        'qty' => $qty,
                        'qty_per_piece' => $qpp,
                        'weight_kg' => $wt,
                        'rate' => $rate,
                        'amount' => $amt
                    ];
                }

                if (empty($cleanLines)) {
                    $pdo->rollBack();
                    echo json_encode(['status' => 'error', 'error' => 'No valid items with quantity > 0.']);
                    exit;
                }

                $cntStmt = $pdo->prepare("SELECT COUNT(*) FROM customer_portal_orders WHERE company_id = ?");
                $cntStmt->execute([$cpCompId]);
                $seq = intval($cntStmt->fetchColumn()) + 1;
                $orderNo = 'PO-' . date('ym') . '-' . str_pad($seq, 4, '0', STR_PAD_LEFT);

                $ordIns = $pdo->prepare("
                    INSERT INTO customer_portal_orders
                    (company_id, order_no, customer_id, order_date, total_qty, total_weight, total_amount, remarks, status)
                    VALUES (?, ?, ?, CURDATE(), ?, ?, ?, ?, 'Pending')
                ");
                $ordIns->execute([$cpCompId, $orderNo, $cpCustId, $totQty, $totWeight, $totAmount, $remarks]);
                $portalOrderId = intval($pdo->lastInsertId());

                $lineIns = $pdo->prepare("
                    INSERT INTO customer_portal_order_items
                    (portal_order_id, item_id, item_code, item_name, unit, qty, qty_per_piece, weight_kg, rate, amount)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                ");
                foreach ($cleanLines as $ln) {
                    $lineIns->execute([
                        $portalOrderId, $ln['item_id'], $ln['item_code'], $ln['item_name'], $ln['unit'],
                        $ln['qty'], $ln['qty_per_piece'], $ln['weight_kg'], $ln['rate'], $ln['amount']
                    ]);
                }

                $pdo->commit();
                echo json_encode(['status' => 'success', 'order_no' => $orderNo, 'order_id' => $portalOrderId]);
                exit;
            } catch (Exception $eTx) {
                $pdo->rollBack();
                throw $eTx;
            }
        }

        if ($action === 'portal_my_orders') {
            $syncDeliveredFromSaleOrders($cpCompId);
            $stmt = $pdo->prepare("
                SELECT o.*,
                       CASE
                           WHEN o.status = 'Delivered' AND o.delivered_at IS NOT NULL AND o.delivered_at <= DATE_SUB(NOW(), INTERVAL 24 HOUR)
                           THEN 'Completed'
                           ELSE o.status
                       END as display_status
                FROM customer_portal_orders o
                WHERE o.customer_id = ? AND o.company_id = ?
                ORDER BY o.id DESC
            ");
            $stmt->execute([$cpCustId, $cpCompId]);
            $orders = $stmt->fetchAll(PDO::FETCH_ASSOC);

            $itemStmt = $pdo->prepare("SELECT * FROM customer_portal_order_items WHERE portal_order_id = ? ORDER BY id ASC");
            foreach ($orders as &$ord) {
                $itemStmt->execute([intval($ord['id'])]);
                $ord['items'] = $itemStmt->fetchAll(PDO::FETCH_ASSOC);
            }
            echo json_encode(['status' => 'success', 'data' => $orders]);
            exit;
        }

        if ($action === 'portal_my_ledger') {
            $fromDate = $_GET['from_date'] ?? date('Y-m-01');
            $toDate = $_GET['to_date'] ?? date('Y-m-d');

            // Opening balance before $fromDate
            $obStmt = $pdo->prepare("SELECT COALESCE(SUM(debit - credit), 0) FROM coa_opening_balances WHERE coa_id = ? AND company_id = ?");
            $obStmt->execute([$cpCoaId, $cpCompId]);
            $opening = floatval($obStmt->fetchColumn());

            // Pre-period movements
            $preQueries = [
                ["SELECT COALESCE(SUM(net_total),0) FROM sale_invoices WHERE customer_coa_id = ? AND company_id = ? AND invoice_date < ? AND is_cancelled = 0", 1],
                ["SELECT COALESCE(SUM(net_total),0) FROM sale_returns WHERE customer_coa_id = ? AND company_id = ? AND return_date < ? AND is_cancelled = 0", -1],
                ["SELECT COALESCE(SUM(total_credited),0) FROM cash_receipt_items i INNER JOIN cash_receipts r ON i.receipt_id = r.id WHERE i.coa_id = ? AND r.company_id = ? AND r.receipt_date < ? AND r.is_cancelled = 0", -1],
                ["SELECT COALESCE(SUM(total_credited),0) FROM bank_receipt_items i INNER JOIN bank_receipts r ON i.receipt_id = r.id WHERE i.coa_id = ? AND r.company_id = ? AND r.receipt_date < ? AND r.is_cancelled = 0", -1],
                ["SELECT COALESCE(SUM(i.debit - i.credit),0) FROM general_journal_voucher_items i INNER JOIN general_journal_vouchers v ON i.voucher_id = v.id WHERE i.coa_id = ? AND v.company_id = ? AND v.voucher_date < ? AND v.is_cancelled = 0", 1]
            ];
            foreach ($preQueries as $pq) {
                try {
                    $st = $pdo->prepare($pq[0]);
                    $st->execute([$cpCoaId, $cpCompId, $fromDate]);
                    $opening += floatval($st->fetchColumn()) * $pq[1];
                } catch (Exception $e) {}
            }

            // Period transactions
            $rows = [];
            $periodSqls = [
                "SELECT invoice_date as tx_date, CONCAT('SI-', serial_no) as ref_no, COALESCE(remarks, 'Sale Invoice') as description, net_total as debit, 0 as credit FROM sale_invoices WHERE customer_coa_id = ? AND company_id = ? AND invoice_date BETWEEN ? AND ? AND is_cancelled = 0",
                "SELECT return_date as tx_date, CONCAT('SR-', serial_no) as ref_no, COALESCE(remarks, 'Sale Return') as description, 0 as debit, net_total as credit FROM sale_returns WHERE customer_coa_id = ? AND company_id = ? AND return_date BETWEEN ? AND ? AND is_cancelled = 0",
                "SELECT r.receipt_date as tx_date, CONCAT('CR-', r.serial_no) as ref_no, COALESCE(NULLIF(TRIM(i.description),''), r.remarks, 'Cash Receipt') as description, 0 as debit, i.total_credited as credit FROM cash_receipt_items i INNER JOIN cash_receipts r ON i.receipt_id = r.id WHERE i.coa_id = ? AND r.company_id = ? AND r.receipt_date BETWEEN ? AND ? AND r.is_cancelled = 0",
                "SELECT r.receipt_date as tx_date, CONCAT('BR-', r.serial_no) as ref_no, COALESCE(NULLIF(TRIM(i.description),''), r.remarks, 'Bank Receipt') as description, 0 as debit, i.total_credited as credit FROM bank_receipt_items i INNER JOIN bank_receipts r ON i.receipt_id = r.id WHERE i.coa_id = ? AND r.company_id = ? AND r.receipt_date BETWEEN ? AND ? AND r.is_cancelled = 0",
                "SELECT v.voucher_date as tx_date, CONCAT('JV-', v.serial_no) as ref_no, COALESCE(NULLIF(TRIM(i.description),''), v.description, 'Journal Voucher') as description, i.debit, i.credit FROM general_journal_voucher_items i INNER JOIN general_journal_vouchers v ON i.voucher_id = v.id WHERE i.coa_id = ? AND v.company_id = ? AND v.voucher_date BETWEEN ? AND ? AND v.is_cancelled = 0"
            ];
            foreach ($periodSqls as $sql) {
                try {
                    $st = $pdo->prepare($sql);
                    $st->execute([$cpCoaId, $cpCompId, $fromDate, $toDate]);
                    foreach ($st->fetchAll(PDO::FETCH_ASSOC) as $r) {
                        $rows[] = $r;
                    }
                } catch (Exception $e) {}
            }

            usort($rows, function($a, $b) {
                $c = strcmp($a['tx_date'] ?? '', $b['tx_date'] ?? '');
                return $c !== 0 ? $c : strcmp($a['ref_no'] ?? '', $b['ref_no'] ?? '');
            });

            $running = $opening;
            $totDebit = 0; $totCredit = 0;
            foreach ($rows as &$r) {
                $d = floatval($r['debit'] ?? 0);
                $c = floatval($r['credit'] ?? 0);
                $totDebit += $d;
                $totCredit += $c;
                $running += ($d - $c);
                $r['balance'] = $running;
            }

            echo json_encode([
                'status' => 'success',
                'opening_balance' => $opening,
                'total_debit' => $totDebit,
                'total_credit' => $totCredit,
                'closing_balance' => $running,
                'rows' => $rows
            ]);
            exit;
        }
    }

    echo json_encode(['status' => 'error', 'error' => 'Invalid action']);
} catch (Exception $e) {
    http_response_code(500);
    echo json_encode(['status' => 'error', 'error' => $e->getMessage()]);
}

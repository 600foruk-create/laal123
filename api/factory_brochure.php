<?php
header('Content-Type: application/json');
require_once 'db_config.php';

try {
    $pdo->exec("
        CREATE TABLE IF NOT EXISTS factory_brochure_settings (
            id INT AUTO_INCREMENT PRIMARY KEY,
            company_id INT NOT NULL UNIQUE,
            content_json LONGTEXT NOT NULL,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    ");

    if ($_SERVER['REQUEST_METHOD'] === 'GET') {
        $action = $_GET['action'] ?? 'get';
        $company_id = intval($_GET['company_id'] ?? 1);

        if ($action === 'get') {
            $stmt = $pdo->prepare("SELECT content_json FROM factory_brochure_settings WHERE company_id = ? LIMIT 1");
            $stmt->execute([$company_id]);
            $row = $stmt->fetch(PDO::FETCH_ASSOC);
            $data = ($row && !empty($row['content_json'])) ? json_decode($row['content_json'], true) : null;
            echo json_encode(['status' => 'success', 'data' => $data]);
            exit;
        }
    }

    if ($_SERVER['REQUEST_METHOD'] === 'POST') {
        $input = json_decode(file_get_contents('php://input'), true) ?: [];
        $action = $input['action'] ?? 'save';
        $company_id = intval($input['company_id'] ?? 1);

        if ($action === 'save') {
            $content = $input['content'] ?? null;
            if (!is_array($content)) {
                echo json_encode(['status' => 'error', 'error' => 'Invalid content payload']);
                exit;
            }
            $json = json_encode($content, JSON_UNESCAPED_UNICODE);
            $stmt = $pdo->prepare("
                INSERT INTO factory_brochure_settings (company_id, content_json)
                VALUES (?, ?)
                ON DUPLICATE KEY UPDATE content_json = VALUES(content_json)
            ");
            $stmt->execute([$company_id, $json]);
            echo json_encode(['status' => 'success']);
            exit;
        }

        if ($action === 'reset') {
            $stmt = $pdo->prepare("DELETE FROM factory_brochure_settings WHERE company_id = ?");
            $stmt->execute([$company_id]);
            echo json_encode(['status' => 'success']);
            exit;
        }
    }

    echo json_encode(['status' => 'error', 'error' => 'Invalid request']);
} catch (Exception $e) {
    http_response_code(500);
    echo json_encode(['status' => 'error', 'error' => $e->getMessage()]);
}

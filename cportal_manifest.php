<?php
header('Content-Type: application/manifest+json; charset=utf-8');
require_once __DIR__ . '/api/db_config.php';

$companyName = 'Customer Portal';
try {
    $st = $pdo->prepare("SELECT name FROM companies WHERE id = 1 LIMIT 1");
    $st->execute();
    $row = $st->fetch(PDO::FETCH_ASSOC);
    if ($row && !empty($row['name'])) {
        $companyName = $row['name'];
    }
} catch (Exception $e) {}

$icon = file_exists(__DIR__ . '/assets/logos/favicon.png') ? 'assets/logos/favicon.png' : 'assets/logos/logo.png';

echo json_encode([
    'name' => $companyName . ' - Customer Portal',
    'short_name' => 'Order Portal',
    'start_url' => './cportal.php',
    'scope' => './',
    'display' => 'standalone',
    'background_color' => '#134E4A',
    'theme_color' => '#134E4A',
    'icons' => [
        [
            'src' => $icon,
            'sizes' => '192x192',
            'type' => 'image/png',
            'purpose' => 'any maskable'
        ],
        [
            'src' => $icon,
            'sizes' => '512x512',
            'type' => 'image/png',
            'purpose' => 'any maskable'
        ]
    ]
], JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);

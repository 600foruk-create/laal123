<?php
require_once __DIR__ . '/api/db_config.php';

$company_id = max(1, intval($_GET['c'] ?? 1));
$savedData = null;
$logoSrc = '';

try {
    $stmtLogo = $pdo->prepare("SELECT logo_data FROM companies WHERE id = ? LIMIT 1");
    $stmtLogo->execute([$company_id]);
    $logoRow = $stmtLogo->fetch(PDO::FETCH_ASSOC);
    if ($logoRow && !empty($logoRow['logo_data'])) {
        $logoSrc = $logoRow['logo_data'];
    }
} catch (Exception $e) {
    $logoSrc = '';
}
if (!$logoSrc && file_exists(__DIR__ . '/assets/logos/logo.png')) {
    $logoSrc = 'assets/logos/logo.png';
}

try {
    $stmt = $pdo->prepare("SELECT content_json FROM factory_brochure_settings WHERE company_id = ? LIMIT 1");
    $stmt->execute([$company_id]);
    $row = $stmt->fetch(PDO::FETCH_ASSOC);
    if ($row && !empty($row['content_json'])) {
        $savedData = json_decode($row['content_json'], true);
    }
} catch (Exception $e) {
    $savedData = null;
}

$titleText = ($savedData && !empty($savedData['header_title'])) ? $savedData['header_title'] : 'SEASTONE PVC PIPE INDUSTRIES';
$subText   = ($savedData && !empty($savedData['header_subtitle'])) ? $savedData['header_subtitle'] : 'Premium uPVC Pipes & Fittings | BSS 3505 & PSI 3051 Technical Catalog';

$rawHtml = file_get_contents(__DIR__ . '/Navigation/About/factory_brochure.html');
// Keep only the main brochure markup before the <script> tag
$scriptPos = strpos($rawHtml, '<script>');
if ($scriptPos !== false) {
    $rawHtml = substr($rawHtml, 0, $scriptPos);
}
// Remove edit & whatsapp modals from public view
$editPos = strpos($rawHtml, '<!-- Edit Brochure Content Modal -->');
if ($editPos !== false) {
    $rawHtml = substr($rawHtml, 0, $editPos) . '</div>';
}
?>
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title><?php echo htmlspecialchars($titleText); ?> - Product Catalog</title>
    <meta name="description" content="<?php echo htmlspecialchars($subText); ?>">
    <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css">
    <style>
        body {
            margin: 0;
            padding: 0;
            background: #f1f5f9;
            font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
        }
        .pub-shell {
            max-width: 1120px;
            margin: 16px auto;
            background: #ffffff;
            border-radius: 12px;
            box-shadow: 0 8px 28px rgba(15, 23, 42, 0.08);
            overflow: hidden;
        }
        #factoryBrochureWrapper {
            height: auto !important;
            max-height: none !important;
            overflow: visible !important;
        }
        /* Hide internal ERP buttons (WhatsApp & Edit Content) on public brochure link */
        #factoryBrochureWrapper .no-print button[onclick*="WhatsApp"],
        #factoryBrochureWrapper .no-print button[onclick*="Editor"] {
            display: none !important;
        }
        /* Prevent company logo clipping */
        #fbLogoSlot {
            flex-shrink: 0 !important;
            width: auto !important;
            min-width: 60px !important;
            height: 60px !important;
            padding: 0 !important;
            background: #ffffff !important;
        }
        #fbCompanyLogoImg {
            height: 60px !important;
            width: auto !important;
            max-width: 140px !important;
            object-fit: contain !important;
            padding: 4px 8px !important;
        }
        @media (max-width: 640px) {
            .pub-shell {
                margin: 0;
                border-radius: 0;
                box-shadow: none;
            }
            #factoryBrochureWrapper {
                padding: 12px !important;
            }
            #factoryBrochureWrapper > div:first-of-type {
                padding: 16px 14px !important;
                margin-bottom: 16px !important;
                flex-direction: column !important;
                align-items: flex-start !important;
                gap: 12px !important;
            }
            #factoryBrochureWrapper > div:first-of-type > div:first-child {
                gap: 12px !important;
                width: 100%;
            }
            #fbHeaderTitle {
                font-size: 18px !important;
                line-height: 1.25 !important;
            }
            #fbHeaderSubtitle {
                font-size: 12px !important;
            }
            #factoryBrochureWrapper .no-print {
                width: 100%;
            }
            #factoryBrochureWrapper .no-print button {
                width: 100%;
                justify-content: center;
            }
        }
        @media print {
            body { background: #ffffff; }
            .pub-shell { margin: 0; box-shadow: none; border-radius: 0; }
            .no-print { display: none !important; }
        }
    </style>
</head>
<body>
    <div class="pub-shell">
        <?php echo $rawHtml; ?>
    </div>
    <script>
    (function() {
        var logoSrc = <?php echo json_encode($logoSrc); ?>;
        if (logoSrc) {
            var img = document.getElementById('fbCompanyLogoImg');
            var icon = document.getElementById('fbDefaultLogoIcon');
            if (img) {
                img.src = logoSrc;
                img.style.display = 'block';
                if (icon) icon.style.display = 'none';
            }
        }
        var data = <?php echo json_encode($savedData, JSON_UNESCAPED_UNICODE); ?>;
        if (!data) return;
        var map = {
            header_title: 'fbHeaderTitle',
            header_subtitle: 'fbHeaderSubtitle',
            profile_text: 'fbProfileText',
            profile_highlight: 'fbProfileHighlight',
            b1_title: 'fbBadge1Title', b1_sub: 'fbBadge1Sub',
            b2_title: 'fbBadge2Title', b2_sub: 'fbBadge2Sub',
            b3_title: 'fbBadge3Title', b3_sub: 'fbBadge3Sub',
            c1_code: 'fbCard1Code', c1_title: 'fbCard1Title', c1_desc: 'fbCard1Desc', c1_meta: 'fbCard1Meta',
            c2_code: 'fbCard2Code', c2_title: 'fbCard2Title', c2_desc: 'fbCard2Desc', c2_meta: 'fbCard2Meta',
            c3_code: 'fbCard3Code', c3_title: 'fbCard3Title', c3_desc: 'fbCard3Desc', c3_meta: 'fbCard3Meta',
            c4_code: 'fbCard4Code', c4_title: 'fbCard4Title', c4_desc: 'fbCard4Desc', c4_meta: 'fbCard4Meta',
            footer_title: 'fbFooterTitle', footer_desc: 'fbFooterDesc',
            footer_phone: 'fbFooterPhone', footer_tax: 'fbFooterTax'
        };
        Object.keys(map).forEach(function(k) {
            var el = document.getElementById(map[k]);
            if (el && data[k] !== undefined && data[k] !== null && String(data[k]).trim() !== '') {
                el.textContent = data[k];
            }
        });
    })();
    </script>
</body>
</html>

<?php
$lang = (isset($_GET['lang']) && $_GET['lang'] === 'en') ? 'en' : 'ur';
$rawHtml = file_get_contents(__DIR__ . '/Navigation/About/marketing_brochure.html');
?>
<!DOCTYPE html>
<html lang="<?php echo $lang; ?>">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Softifyx Financials &amp; Industrial ERP - Brochure</title>
    <meta name="description" content="Complete Manufacturing, Pipe Industry, Inventory, POS, FBR Digital Invoicing & Accounting ERP Suite.">
    <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css">
    <style>
        :root { --theme-primary: #1F4E79; }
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
        #marketingBrochureWrapper {
            height: auto !important;
            max-height: none !important;
            overflow: visible !important;
        }
        /* Hide internal PIN badge and WhatsApp share button on public view */
        #marketingBrochureWrapper > div:first-child,
        #mbBtnWhatsApp,
        #mbWhatsAppModal {
            display: none !important;
        }
        @media (max-width: 640px) {
            .pub-shell { margin: 0; border-radius: 0; box-shadow: none; }
            #marketingBrochureWrapper { padding: 12px !important; }
            #mbHeroTitle { font-size: 20px !important; }
            #mbHeroSubtitle { font-size: 13px !important; }
        }
        @media print {
            body { background: #ffffff; }
            .pub-shell { margin: 0; box-shadow: none; border-radius: 0; }
            .no-print { display: none !important; }
        }
    </style>
    <script>
        window.__mbInitialLang = <?php echo json_encode($lang); ?>;
    </script>
</head>
<body>
    <div class="pub-shell">
        <?php echo $rawHtml; ?>
    </div>
</body>
</html>
